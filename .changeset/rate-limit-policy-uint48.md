---
"@zerodev/permissions": patch
---

fix: `toRateLimitPolicy` encodes `interval`, `count` and `startAt` as the uint48 fields the rate limit policy contracts read. A value that doesn't fit, or isn't a whole number, now throws instead of producing data whose fields are shifted or that isn't valid hex. Valid values encode exactly as before.
