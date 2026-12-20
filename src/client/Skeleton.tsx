export const Skeleton = ({ w = '100%', h = '1rem' }: { w?: string; h?: string }) => <i className="skeleton" style={{ width: w, height: h }} aria-hidden="true" />;

export const SkeletonRows = ({ rows = 10 }) => (
  <div className="skeleton-rows" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <Skeleton key={i} h="2rem" />)}
  </div>
);
