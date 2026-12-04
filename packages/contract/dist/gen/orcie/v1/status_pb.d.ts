import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/status.proto.
 */
export declare const file_orcie_v1_status: GenFile;
/**
 * Status route body: release version and build id, nothing else (spec 10 scenario 30, D15).
 *
 * @generated from message orcie.v1.StatusBody
 */
export type StatusBody = Message<"orcie.v1.StatusBody"> & {
    /**
     * @generated from field: string version = 1;
     */
    version: string;
    /**
     * @generated from field: string build = 2;
     */
    build: string;
};
/**
 * Status route body: release version and build id, nothing else (spec 10 scenario 30, D15).
 *
 * @generated from message orcie.v1.StatusBody
 */
export type StatusBodyJson = {
    /**
     * @generated from field: string version = 1;
     */
    version?: string;
    /**
     * @generated from field: string build = 2;
     */
    build?: string;
};
/**
 * Describes the message orcie.v1.StatusBody.
 * Use `create(StatusBodySchema)` to create a new message.
 */
export declare const StatusBodySchema: GenMessage<StatusBody, {
    jsonType: StatusBodyJson;
}>;
