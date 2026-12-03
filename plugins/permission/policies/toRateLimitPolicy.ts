import { concatHex, encodePacked } from "viem"
import { PolicyFlags } from "../constants.js"
import {
    RATE_LIMIT_POLICY_CONTRACT,
    RATE_LIMIT_POLICY_WITH_RESET_CONTRACT
} from "../constants.js"
import type { Policy, PolicyParams } from "../types.js"

export type RateLimitPolicyParams = PolicyParams & {
    interval?: number
    count: number
    startAt?: number
}

export function toRateLimitPolicy({
    policyAddress = RATE_LIMIT_POLICY_CONTRACT,
    policyFlag = PolicyFlags.FOR_ALL_VALIDATION,
    interval = 0,
    count,
    startAt = 0
}: RateLimitPolicyParams): Policy {
    return {
        getPolicyData: () => {
            // The policy contracts read each field as a uint48, so encode them as
            // uint48: a value that doesn't fit (or isn't a whole number) throws
            // instead of shifting the fields after it.
            if (policyAddress === RATE_LIMIT_POLICY_CONTRACT) {
                return encodePacked(
                    ["uint48", "uint48", "uint48"],
                    [interval, count, startAt]
                )
            } else if (
                policyAddress === RATE_LIMIT_POLICY_WITH_RESET_CONTRACT
            ) {
                if (startAt !== 0 && startAt !== undefined) {
                    throw new Error(
                        "RATE_LIMIT_POLICY_WITH_RESET_CONTRACT does not support startAt"
                    )
                }
                return encodePacked(["uint48", "uint48"], [interval, count])
            } else {
                throw new Error("Invalid policy address")
            }
        },
        getPolicyInfoInBytes: () => {
            return concatHex([policyFlag, policyAddress])
        },
        policyParams: {
            type: "rate-limit",
            policyAddress,
            policyFlag,
            interval,
            count,
            startAt
        } as RateLimitPolicyParams & { type: "rate-limit" }
    }
}
