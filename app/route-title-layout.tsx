import type { Metadata } from "next";
import type { ReactNode } from "react";

export function createRouteMetadata(title: string): Metadata {
  return { title };
}

export function RouteTitleLayout({ children }: { children: ReactNode }) {
  return children;
}
