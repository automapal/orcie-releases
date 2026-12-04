import type { GenExtension, GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { FieldOptions } from "@bufbuild/protobuf/wkt";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/options.proto.
 */
export declare const file_orcie_v1_options: GenFile;
/**
 * Wire rules carried as schema data (ARCHITECTURE section 10, D18, D21). `npm run gen` turns them
 * into TypeScript and Python types and into rules data that both languages validate against.
 *
 * @generated from message orcie.v1.FieldRules
 */
export type FieldRules = Message<"orcie.v1.FieldRules"> & {
    /**
     * The field is a string on the wire and must be one of these values (D21).
     *
     * @generated from field: repeated string allowed = 1;
     */
    allowed: string[];
    /**
     * The string must match this regular expression (full match).
     *
     * @generated from field: string pattern = 2;
     */
    pattern: string;
    /**
     * Integer fields: smallest allowed value.
     *
     * @generated from field: optional uint32 min = 3;
     */
    min?: number | undefined;
    /**
     * Must be present on the wire.
     *
     * @generated from field: bool required = 4;
     */
    required: boolean;
};
/**
 * Wire rules carried as schema data (ARCHITECTURE section 10, D18, D21). `npm run gen` turns them
 * into TypeScript and Python types and into rules data that both languages validate against.
 *
 * @generated from message orcie.v1.FieldRules
 */
export type FieldRulesJson = {
    /**
     * The field is a string on the wire and must be one of these values (D21).
     *
     * @generated from field: repeated string allowed = 1;
     */
    allowed?: string[];
    /**
     * The string must match this regular expression (full match).
     *
     * @generated from field: string pattern = 2;
     */
    pattern?: string;
    /**
     * Integer fields: smallest allowed value.
     *
     * @generated from field: optional uint32 min = 3;
     */
    min?: number;
    /**
     * Must be present on the wire.
     *
     * @generated from field: bool required = 4;
     */
    required?: boolean;
};
/**
 * Describes the message orcie.v1.FieldRules.
 * Use `create(FieldRulesSchema)` to create a new message.
 */
export declare const FieldRulesSchema: GenMessage<FieldRules, {
    jsonType: FieldRulesJson;
}>;
/**
 * @generated from extension: orcie.v1.FieldRules rules = 50001;
 */
export declare const rules: GenExtension<FieldOptions, FieldRules>;
