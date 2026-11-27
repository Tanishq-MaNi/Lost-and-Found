import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Loader from "../../components/common/Loader";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { reportService } from "../../services/reportService";
import { CATEGORIES, cap } from "../../utils/format";

const inputClass =
    "w-full rounded-lg border border-white/10 bg-[#19202A] p-3 text-sm outline-none focus:border-sky-500";

const EditReport = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { notify } = useToast();

    const [report, setReport] = useState(null);
    const [form, setForm] = useState({
        title: "",
        description: "",
        category: "other",
        location: "",
        incidentDate: "",
        contactInfo: "",
    });

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadReport() {
            try {
                const data = await reportService.get(id);

                if (!active) return;

                const ownerId = String(
                    data.reportedBy?._id ?? data.reportedBy
                );

                if (
                    ownerId !== String(user.id) ||
                    !["pending", "rejected"].includes(data.status)
                ) {
                    setError("You cannot edit this report.");
                    return;
                }

                setReport(data);

                setForm({
                    title: data.title || "",
                    description: data.description || "",
                    category: data.category || "other",
                    location: data.location || "",
                    incidentDate: data.incidentDate
                        ? new Date(data.incidentDate).toISOString().slice(0, 10)
                        : "",
                    contactInfo: data.contactInfo || "",
                });
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        loadReport();

        return () => {
            active = false;
        };
    }, [id, user.id]);

    const handleChange = (e) => {
        setForm((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (submitting) return;

        setSubmitting(true);

        try {
            await reportService.update(id, form);

            notify("Report updated and sent for admin review.");
            navigate("/my-reports");
        } catch (err) {
            notify(err.message, "error");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <Loader />;

    if (error || !report) {
        return (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
                <p className="text-sm text-red-300">
                    {error || "Report not found."}
                </p>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="mt-4 text-sm text-sky-400 hover:text-sky-300"
                >
                    Go back
                </button>
            </div>
        );
    }

    const today = new Date().toLocaleDateString("en-CA");
    const isLost = report.type === "lost";

    return (
        <div>
            <h1 className="text-2xl font-semibold">Edit Report</h1>

            <p className="mt-2 text-sm text-gray-400">
                Update your item details. After saving, your report will be submitted
                for admin review again.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
                <div>
                    <label htmlFor="title" className="mb-2 block text-sm">
                        Item name
                    </label>
                    <input
                        id="title"
                        required
                        name="title"
                        maxLength={100}
                        value={form.title}
                        onChange={handleChange}
                        className={inputClass}
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="category" className="mb-2 block text-sm">
                            Category
                        </label>
                        <select
                            id="category"
                            name="category"
                            value={form.category}
                            onChange={handleChange}
                            className={inputClass}
                        >
                            {CATEGORIES.map((category) => (
                                <option key={category} value={category}>
                                    {cap(category)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="incidentDate" className="mb-2 block text-sm">
                            {isLost ? "Date lost" : "Date found"}
                        </label>
                        <input
                            id="incidentDate"
                            required
                            type="date"
                            name="incidentDate"
                            max={today}
                            value={form.incidentDate}
                            onChange={handleChange}
                            className={inputClass}
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="location" className="mb-2 block text-sm">
                        {isLost ? "Last seen location" : "Found location"}
                    </label>
                    <input
                        id="location"
                        required
                        name="location"
                        value={form.location}
                        onChange={handleChange}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label htmlFor="description" className="mb-2 block text-sm">
                        Description
                    </label>
                    <textarea
                        id="description"
                        required
                        name="description"
                        rows={4}
                        maxLength={2000}
                        value={form.description}
                        onChange={handleChange}
                        className={`${inputClass} resize-y`}
                    />
                </div>

                <div>
                    <label htmlFor="contactInfo" className="mb-2 block text-sm">
                        Contact info (optional)
                    </label>
                    <input
                        id="contactInfo"
                        name="contactInfo"
                        value={form.contactInfo}
                        onChange={handleChange}
                        className={inputClass}
                    />
                </div>

                <div className="flex flex-wrap gap-3">
                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {submitting ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        disabled={submitting}
                        className="rounded-lg border border-white/10 px-5 py-3 text-sm font-semibold text-gray-300 hover:bg-white/5"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
};

export default EditReport;