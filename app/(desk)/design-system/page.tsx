import { notFound } from "next/navigation";
import { Gallery } from "@/components/design-system/Gallery";

// Component gallery for developers (tokens, contrast and every shared component). Not served in production.
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Gallery />;
}
