import { describe, expect, test } from "bun:test"
import { size } from "viem"
import {
    RATE_LIMIT_POLICY_CONTRACT,
    RATE_LIMIT_POLICY_WITH_RESET_CONTRACT
} from "../constants.js"
import { toRateLimitPolicy } from "./toRateLimitPolicy.js"

// Both rate limit policy contracts read their data as packed uint48 fields:
// interval, count and (standard contract only) startAt.
const MAX_UINT48 = 2 ** 48 - 1
const notUint48 = [2 ** 48, Number.MAX_SAFE_INTEGER, -1, 1.5]

describe("toRateLimitPolicy", () => {
    test("standard contract: interval, count and startAt as three uint48s", () => {
        const policy = toRateLimitPolicy({
            interval: 60,
            count: 5,
            startAt: 1_800_000_000
        })
        expect(policy.getPolicyData()).toBe(
            "0x00000000003c00000000000500006b49d200"
        )
        expect(toRateLimitPolicy({ count: 1 }).getPolicyData()).toBe(
            "0x000000000000000000000001000000000000"
        )
    })

    test("contract with reset: interval and count as two uint48s", () => {
        const policy = toRateLimitPolicy({
            policyAddress: RATE_LIMIT_POLICY_WITH_RESET_CONTRACT,
            interval: 60,
            count: 5
        })
        expect(policy.getPolicyData()).toBe("0x00000000003c000000000005")
        expect(() =>
            toRateLimitPolicy({
                policyAddress: RATE_LIMIT_POLICY_WITH_RESET_CONTRACT,
                count: 5,
                startAt: 1
            }).getPolicyData()
        ).toThrow("does not support startAt")
    })

    test("accepts the largest uint48 in every field", () => {
        expect(
            toRateLimitPolicy({
                interval: MAX_UINT48,
                count: MAX_UINT48,
                startAt: MAX_UINT48
            }).getPolicyData()
        ).toBe(`0x${"ff".repeat(18)}`)
        expect(
            toRateLimitPolicy({
                policyAddress: RATE_LIMIT_POLICY_WITH_RESET_CONTRACT,
                interval: MAX_UINT48,
                count: MAX_UINT48
            }).getPolicyData()
        ).toBe(`0x${"ff".repeat(12)}`)
    })

    // A value that doesn't fit used to come out as malformed hex: an odd length
    // that shifts every field after it, or a "-" or "." inside the data.
    for (const field of ["interval", "count", "startAt"] as const) {
        for (const value of notUint48) {
            test(`rejects ${field} ${value} (standard contract)`, () => {
                const policy = toRateLimitPolicy({
                    interval: 60,
                    count: 5,
                    startAt: 0,
                    [field]: value
                })
                expect(() => policy.getPolicyData()).toThrow()
            })
        }
    }
    for (const field of ["interval", "count"] as const) {
        for (const value of notUint48) {
            test(`rejects ${field} ${value} (contract with reset)`, () => {
                const policy = toRateLimitPolicy({
                    policyAddress: RATE_LIMIT_POLICY_WITH_RESET_CONTRACT,
                    interval: 60,
                    count: 5,
                    [field]: value
                })
                expect(() => policy.getPolicyData()).toThrow()
            })
        }
    }

    test("every accepted value encodes to the contract's fixed size", () => {
        const values = [0, 1, 60, 2 ** 32, MAX_UINT48]
        for (const interval of values) {
            for (const count of values) {
                const standard = toRateLimitPolicy({
                    interval,
                    count,
                    startAt: count
                }).getPolicyData()
                expect(size(standard)).toBe(18)
                const withReset = toRateLimitPolicy({
                    policyAddress: RATE_LIMIT_POLICY_WITH_RESET_CONTRACT,
                    interval,
                    count
                }).getPolicyData()
                expect(size(withReset)).toBe(12)
                expect(standard.slice(0, 26)).toBe(withReset)
            }
        }
    })

    test("rejects an unknown policy address", () => {
        expect(() =>
            toRateLimitPolicy({
                policyAddress: "0x0000000000000000000000000000000000000001",
                count: 1
            }).getPolicyData()
        ).toThrow("Invalid policy address")
        expect(
            toRateLimitPolicy({
                policyAddress: RATE_LIMIT_POLICY_CONTRACT,
                count: 1
            }).getPolicyData()
        ).toBe("0x000000000000000000000001000000000000")
    })
})
