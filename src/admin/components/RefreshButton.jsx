import { RefreshCw } from "lucide-react";
import { iconProps } from "../../lib/icons";

export default function RefreshButton({ onClick, loading }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="row-btn row-btn-teal row-btn-lg focus-ring"
    >
      <RefreshCw
        {...iconProps(16)}
        className={`shrink-0 ${loading ? "animate-spin" : ""}`}
      />
      Refresh
    </button>
  );
}
