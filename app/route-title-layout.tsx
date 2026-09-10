import type { Metadata } from "next";
import type { ReactNode } from "react";

export function createRouteMetadata(title: string): Metadata {
  return { title: { absolute: title } };
}

export function createNoIndexMetadata(title: string): Metadata {
  return {
    ...createRouteMetadata(title),
    robots: { index: false, follow: false },
  };
}

export function RouteTitleLayout({ children }: { children: ReactNode }) {
  return children;
}
