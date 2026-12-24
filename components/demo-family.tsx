"use client";

import { useMemo } from "react";
import { DEMO_ROOT } from "@/lib/demo";
import type { DemoStories } from "@/lib/demo-voices";
import type { Tree } from "@/lib/family/types";
import { FamilyTree } from "./family-tree";
import { demoSource } from "./person-panel";

export function DemoFamily({ tree, stories }: { tree: Tree; stories: DemoStories }) {
  const source = useMemo(() => demoSource(stories), [stories]);
  return <FamilyTree tree={tree} rootId={DEMO_ROOT} startIn="hi-IN" source={source} />;
}
