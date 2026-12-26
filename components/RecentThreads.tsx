"use client";

import { IconHistory } from "@tabler/icons-react";
import { useQuery } from "convex/react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { transition } from "@/lib/motion";
import { NARROW, useMedia } from "@/lib/useMedia";

const SHOWN = 3;

/**
 * The latest threads above the home composer, where the sidebar that lists them is a closed sheet.
 * They step aside downwards, into the composer, as soon as a draft begins.
 */
export default function RecentThreads({ hidden }: { hidden: boolean }) {
  const narrow = useMedia(NARROW);
  const threads = useQuery(api.chat.listThreads);
  const recent = [...(threads ?? [])].sort((a, b) => b.startedAt - a.startedAt).slice(0, SHOWN);
  return (
    <AnimatePresence initial={false}>
      {narrow && !hidden && recent.length > 0 && (
        <m.nav
          key="recent"
          aria-label="Recent threads"
          className="tc-recent"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: transition.enter }}
          exit={{ opacity: 0, y: 8, transition: transition.exit }}
        >
          {recent.map((t) => (
            <Link key={t._id} href={`/t/${t._id}`} className="tc-recent-row">
              <IconHistory size={16} stroke={1.5} aria-hidden />
              <span className="truncate">{t.title}</span>
            </Link>
          ))}
        </m.nav>
      )}
    </AnimatePresence>
  );
}
