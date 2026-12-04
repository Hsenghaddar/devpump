"use client";

import CachingLesson from "@/lifts/system/CachingLesson";
import ConsistentHashingLesson from "@/lifts/system/ConsistentHashingLesson";
import LoadBalancingLesson from "@/lifts/system/LoadBalancingLesson";
import RateLimitingLesson from "@/lifts/system/RateLimitingLesson";

const LESSONS = {
  caching: CachingLesson,
  "load-balancing": LoadBalancingLesson,
  "rate-limiting": RateLimitingLesson,
  "consistent-hashing": ConsistentHashingLesson,
};

export default function SystemSwitch({ lesson }) {
  const L = LESSONS[lesson.lab];
  return L ? <L lesson={lesson} /> : null;
}
