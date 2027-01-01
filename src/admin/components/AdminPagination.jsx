/**
 * Shared Prev/Next pagination footer for admin list/report tables.
 * `pagination`: { page, totalPages, total, hasPrevPage, hasNextPage }
 */
export default function AdminPagination({ pagination, onPrev, onNext, className = "" }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  return (
    <div
      className={`mt-4 flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <p className="text-body-sm text-brown-500">
        Page {pagination.page} of {pagination.totalPages}
        <span className="ml-2 text-brown-400">({pagination.total} total)</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!pagination.hasPrevPage}
          onClick={onPrev}
          className="row-btn row-btn-blue focus-ring px-3.5 py-2"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!pagination.hasNextPage}
          onClick={onNext}
          className="row-btn row-btn-blue focus-ring px-3.5 py-2"
        >
          Next
        </button>
      </div>
    </div>
  );
}
