import { type InviteErrorCode, type InviteView } from "../ports.js";
/** The owner's view of one invite. Anything else the record holds is left behind. */
export declare function ownerInviteView(v: InviteView, now: Date): InviteView;
/** The `invites` event's count: incoming invites showing their code, waiting for the owner. */
export declare function invitesWaiting(list: readonly InviteView[]): number;
/** A store refusal as the owner API answers it. A code outside the agreed eight, or any other failure, is `cloud_unreachable`. */
export declare function inviteRefusal(e: unknown): {
    status: number;
    code: InviteErrorCode;
};
