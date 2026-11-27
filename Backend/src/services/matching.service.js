
import Report from "../models/Report.js";
import Match from "../models/Match.js";

// Minimum score required to create a suggested match.
const MATCH_THRESHOLD = 45;

// Remove common words before comparing descriptions and locations.
const STOP_WORDS = new Set([
    "the", "a", "an", "and", "or", "is", "was", "were",
    "of", "in", "on", "at", "to", "for", "with", "my",
    "this", "that", "it", "i", "me", "by", "from",
    "item", "thing", "lost", "found", "missing",
    "please", "someone", "anyone", "have", "has",
]);

const tokenize = (value = "") => {
    return new Set(
        value
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .split(/\s+/)
            .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    );
};

// Jaccard similarity between two sets, returned as 0–100.
const similarityScore = (first, second) => {
    const a = tokenize(first);
    const b = tokenize(second);

    // Avoid matching descriptions with insufficient information.
    if (a.size < 2 || b.size < 2) return 0;

    const intersection = [...a].filter((word) => b.has(word)).length;
    const union = new Set([...a, ...b]).size;

    return Math.round((intersection / union) * 100);
};

const getDateScore = (firstDate, secondDate) => {
    const difference = Math.abs(
        new Date(firstDate).getTime() - new Date(secondDate).getTime()
    );

    const days = difference / (1000 * 60 * 60 * 24);

    if (days <= 1) return 100;
    if (days <= 3) return 85;
    if (days <= 7) return 65;
    if (days <= 14) return 45;
    if (days <= 30) return 25;

    return 0;
};

const calculateMatchScore = (first, second) => {
    const categoryScore =
        first.category === second.category ? 100 : 0;

    const descriptionScore = similarityScore(
        `${first.title} ${first.description}`,
        `${second.title} ${second.description}`
    );

    const locationScore = similarityScore(
        first.location,
        second.location
    );

    const dateScore = getDateScore(
        first.incidentDate,
        second.incidentDate
    );

    // Weights: category 30%, description 35%,
    // location 20%, incident date 15%.
    const score = Math.round(
        categoryScore * 0.30 +
        descriptionScore * 0.35 +
        locationScore * 0.20 +
        dateScore * 0.15
    );

    return {
        score,
        matchDetails: {
            categoryScore,
            descriptionScore,
            colorScore: 0,
            locationScore,
            dateScore,
            featuresScore: 0,
        },
    };
};

// Generate suggestions when a report becomes published.
export const generateMatchesForReport = async (report) => {
    if (!report || report.status !== "published") {
        return { created: 0 };
    }

    const oppositeType = report.type === "lost" ? "found" : "lost";

    const candidates = await Report.find({
        college: report.college,
        type: oppositeType,
        status: "published",
        _id: { $ne: report._id },
    }).lean();

    let created = 0;

    for (const candidate of candidates) {
        const lostReport = report.type === "lost" ? report : candidate;
        const foundReport = report.type === "found" ? report : candidate;

        const { score, matchDetails } = calculateMatchScore(
            lostReport,
            foundReport
        );
        // Different specific categories should never match.
        if (
            lostReport.category !== foundReport.category &&
            lostReport.category !== "other" &&
            foundReport.category !== "other"
        ) {
            continue;
        }

        if (score < MATCH_THRESHOLD) continue;

        try {
            const result = await Match.updateOne(
                {
                    lostReport: lostReport._id,
                    foundReport: foundReport._id,
                },
                {
                    $set: {
                        college: report.college,
                        lostReportOwner: lostReport.reportedBy,
                        foundReportOwner: foundReport.reportedBy,
                        score,
                        matchDetails,
                    },
                    $setOnInsert: {
                        status: "Suggested",
                    },
                },
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                created++;
            }
        } catch (error) {
            // Another request may have created this unique pair concurrently.
            if (error.code !== 11000) {
                throw error;
            }
        }
    }

    return { created };
};
