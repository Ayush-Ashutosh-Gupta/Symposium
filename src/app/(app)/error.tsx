"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Replace with structured server logging when the logging layer exists.
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">
        Something went wrong
      </h1>
      <p className="text-muted-foreground">
        The page could not be loaded. Try again. If the problem continues, it
        has been logged for review.
      </p>
      {error.digest ? (
        <p className="text-xs text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
      <div>
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
