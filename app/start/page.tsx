import type { Metadata } from "next";
import Link from "next/link";
import { StartForm } from "@/components/start-form";

export const metadata: Metadata = { title: "Start your family · Vansh" };

export default function Start() {
  return (
    <main className="page narrow">
      <Link className="brand" href="/">
        वंश Vansh
      </Link>
      <h1>Start your family</h1>
      <StartForm />
    </main>
  );
}
