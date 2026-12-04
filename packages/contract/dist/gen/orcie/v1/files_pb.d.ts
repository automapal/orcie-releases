import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/files.proto.
 */
export declare const file_orcie_v1_files: GenFile;
/**
 * Upload response: final address and the type the server detected from the bytes (spec 03 section 5, D15).
 *
 * @generated from message orcie.v1.UploadResponse
 */
export type UploadResponse = Message<"orcie.v1.UploadResponse"> & {
    /**
     * Same-origin path under the API prefix.
     *
     * @generated from field: string url = 1;
     */
    url: string;
    /**
     * Detected from the file's bytes, never the client's declared type.
     *
     * @generated from field: string content_type = 2;
     */
    contentType: string;
    /**
     * @generated from field: string name = 3;
     */
    name: string;
    /**
     * @generated from field: uint32 size = 4;
     */
    size: number;
};
/**
 * Upload response: final address and the type the server detected from the bytes (spec 03 section 5, D15).
 *
 * @generated from message orcie.v1.UploadResponse
 */
export type UploadResponseJson = {
    /**
     * Same-origin path under the API prefix.
     *
     * @generated from field: string url = 1;
     */
    url?: string;
    /**
     * Detected from the file's bytes, never the client's declared type.
     *
     * @generated from field: string content_type = 2;
     */
    contentType?: string;
    /**
     * @generated from field: string name = 3;
     */
    name?: string;
    /**
     * @generated from field: uint32 size = 4;
     */
    size?: number;
};
/**
 * Describes the message orcie.v1.UploadResponse.
 * Use `create(UploadResponseSchema)` to create a new message.
 */
export declare const UploadResponseSchema: GenMessage<UploadResponse, {
    jsonType: UploadResponseJson;
}>;
