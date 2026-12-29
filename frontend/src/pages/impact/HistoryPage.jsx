import { useEffect, useState } from "react";
import api, { extractErrorMessage } from "../../services/api";
import { formatKarachiDateTime } from "../../utils/formatters";

export default function HistoryPage() {
  const [records, setRecords] = useState([]);
  const [totals, setTotals] = useState(null);
  const [methodology, setMethodology] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/impact/history"), api.get("/impact/summary")])
      .then(([histRes, sumRes]) => {
        setRecords(histRes.data.records || []);
        setTotals(histRes.data.personal_totals);
        setMethodology(sumRes.data.methodology);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container py-4">
      <h2 className="fw-bold mb-1">Donation History &amp; Impact</h2>
      <p className="text-muted small mb-4">
        Completed surplus handoffs associated with your MealMitar account.
      </p>

      {error && <div className="alert alert-danger small py-2">{error}</div>}

      {totals && (
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="mm-card p-3">
              <div className="small text-muted">Completed Handoffs</div>
              <div className="mm-kpi-value mm-tabular text-dark mt-1">
                {totals.completed_donations}
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="mm-card p-3">
              <div className="small text-muted">Meals Rescued</div>
              <div className="mm-kpi-value mm-tabular text-success mt-1">
                {totals.meals_rescued}
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="mm-card p-3">
              <div className="small text-muted">Est. Food Waste Diverted</div>
              <div className="mm-kpi-value mm-tabular text-primary mt-1">
                {totals.estimated_waste_diverted_kg} kg
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success" />
        </div>
      ) : records.length === 0 ? (
        <div className="mm-card p-5 text-center text-muted">
          <i className="bi bi-clock-history fs-1 d-block mb-2" />
          No completed donation records yet.
        </div>
      ) : (
        <div className="mm-card table-responsive mb-4">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-light">
              <tr>
                <th>Food Item</th>
                <th>Donor</th>
                <th>Recipient</th>
                <th>Quantity</th>
                <th>Meals Rescued</th>
                <th>Est. Waste Diverted</th>
                <th>Completed (PKT)</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.donation_id}>
                  <td>
                    <div className="fw-semibold">{r.listing_title}</div>
                    <div className="text-muted">{r.category_name}</div>
                  </td>
                  <td>{r.donor_name}</td>
                  <td>{r.recipient_name}</td>
                  <td>
                    {r.quantity_value} {r.quantity_unit.toLowerCase()}
                  </td>
                  <td className="fw-semibold text-success">{r.meals_rescued}</td>
                  <td>{r.estimated_waste_diverted_kg} kg</td>
                  <td>{formatKarachiDateTime(r.completed_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {methodology && (
        <div className="alert alert-light border small">
          <strong>Conversion Methodology ({methodology.conversion_rule_version}):</strong>{" "}
          {methodology.note}
        </div>
      )}
    </div>
  );
}
