import type { GenFile, GenMessage } from "@bufbuild/protobuf/codegenv2";
import type { Message } from "@bufbuild/protobuf";
/**
 * Describes the file orcie/v1/people.proto.
 */
export declare const file_orcie_v1_people: GenFile;
/**
 * One person, as the owner sees them in GET /api/people.
 *
 * @generated from message orcie.v1.PersonView
 */
export type PersonView = Message<"orcie.v1.PersonView"> & {
    /**
     * @generated from field: string id = 1;
     */
    id: string;
    /**
     * @generated from field: string display_name = 2;
     */
    displayName: string;
    /**
     * Verified email from Google, lowercased; "" for the owner when signed in only with the local link.
     *
     * @generated from field: string email = 3;
     */
    email: string;
    /**
     * @generated from field: string state = 4;
     */
    state: string;
    /**
     * @generated from field: string role = 5;
     */
    role: string;
    /**
     * @generated from field: string created_at = 6;
     */
    createdAt: string;
    /**
     * @generated from field: optional string last_seen_at = 7;
     */
    lastSeenAt?: string | undefined;
    /**
     * The person has a Google account bound (for the owner: linked in Settings).
     *
     * @generated from field: bool google_linked = 8;
     */
    googleLinked: boolean;
};
/**
 * One person, as the owner sees them in GET /api/people.
 *
 * @generated from message orcie.v1.PersonView
 */
export type PersonViewJson = {
    /**
     * @generated from field: string id = 1;
     */
    id?: string;
    /**
     * @generated from field: string display_name = 2;
     */
    displayName?: string;
    /**
     * Verified email from Google, lowercased; "" for the owner when signed in only with the local link.
     *
     * @generated from field: string email = 3;
     */
    email?: string;
    /**
     * @generated from field: string state = 4;
     */
    state?: string;
    /**
     * @generated from field: string role = 5;
     */
    role?: string;
    /**
     * @generated from field: string created_at = 6;
     */
    createdAt?: string;
    /**
     * @generated from field: optional string last_seen_at = 7;
     */
    lastSeenAt?: string;
    /**
     * The person has a Google account bound (for the owner: linked in Settings).
     *
     * @generated from field: bool google_linked = 8;
     */
    googleLinked?: boolean;
};
/**
 * Describes the message orcie.v1.PersonView.
 * Use `create(PersonViewSchema)` to create a new message.
 */
export declare const PersonViewSchema: GenMessage<PersonView, {
    jsonType: PersonViewJson;
}>;
/**
 * @generated from message orcie.v1.PeopleList
 */
export type PeopleList = Message<"orcie.v1.PeopleList"> & {
    /**
     * @generated from field: repeated orcie.v1.PersonView people = 1;
     */
    people: PersonView[];
};
/**
 * @generated from message orcie.v1.PeopleList
 */
export type PeopleListJson = {
    /**
     * @generated from field: repeated orcie.v1.PersonView people = 1;
     */
    people?: PersonViewJson[];
};
/**
 * Describes the message orcie.v1.PeopleList.
 * Use `create(PeopleListSchema)` to create a new message.
 */
export declare const PeopleListSchema: GenMessage<PeopleList, {
    jsonType: PeopleListJson;
}>;
/**
 * PATCH /api/people/:id. The owner's own record cannot be changed; role is not settable here.
 * Disabling revokes every session of that person and closes their live streams within 5 seconds.
 *
 * @generated from message orcie.v1.PersonPatch
 */
export type PersonPatch = Message<"orcie.v1.PersonPatch"> & {
    /**
     * @generated from field: string state = 1;
     */
    state: string;
};
/**
 * PATCH /api/people/:id. The owner's own record cannot be changed; role is not settable here.
 * Disabling revokes every session of that person and closes their live streams within 5 seconds.
 *
 * @generated from message orcie.v1.PersonPatch
 */
export type PersonPatchJson = {
    /**
     * @generated from field: string state = 1;
     */
    state?: string;
};
/**
 * Describes the message orcie.v1.PersonPatch.
 * Use `create(PersonPatchSchema)` to create a new message.
 */
export declare const PersonPatchSchema: GenMessage<PersonPatch, {
    jsonType: PersonPatchJson;
}>;
/**
 * One sign-in, as the owner sees it in GET /api/sessions. The id is its own random value, never the
 * cookie or a hash of it.
 *
 * @generated from message orcie.v1.SessionView
 */
export type SessionView = Message<"orcie.v1.SessionView"> & {
    /**
     * @generated from field: string id = 1;
     */
    id: string;
    /**
     * @generated from field: string person_id = 2;
     */
    personId: string;
    /**
     * @generated from field: string created_at = 3;
     */
    createdAt: string;
    /**
     * @generated from field: string last_used_at = 4;
     */
    lastUsedAt: string;
    /**
     * This is the session making the request.
     *
     * @generated from field: bool current = 5;
     */
    current: boolean;
    /**
     * @generated from field: bool second_factor_passed = 6;
     */
    secondFactorPassed: boolean;
};
/**
 * One sign-in, as the owner sees it in GET /api/sessions. The id is its own random value, never the
 * cookie or a hash of it.
 *
 * @generated from message orcie.v1.SessionView
 */
export type SessionViewJson = {
    /**
     * @generated from field: string id = 1;
     */
    id?: string;
    /**
     * @generated from field: string person_id = 2;
     */
    personId?: string;
    /**
     * @generated from field: string created_at = 3;
     */
    createdAt?: string;
    /**
     * @generated from field: string last_used_at = 4;
     */
    lastUsedAt?: string;
    /**
     * This is the session making the request.
     *
     * @generated from field: bool current = 5;
     */
    current?: boolean;
    /**
     * @generated from field: bool second_factor_passed = 6;
     */
    secondFactorPassed?: boolean;
};
/**
 * Describes the message orcie.v1.SessionView.
 * Use `create(SessionViewSchema)` to create a new message.
 */
export declare const SessionViewSchema: GenMessage<SessionView, {
    jsonType: SessionViewJson;
}>;
/**
 * @generated from message orcie.v1.SessionList
 */
export type SessionList = Message<"orcie.v1.SessionList"> & {
    /**
     * @generated from field: repeated orcie.v1.SessionView sessions = 1;
     */
    sessions: SessionView[];
};
/**
 * @generated from message orcie.v1.SessionList
 */
export type SessionListJson = {
    /**
     * @generated from field: repeated orcie.v1.SessionView sessions = 1;
     */
    sessions?: SessionViewJson[];
};
/**
 * Describes the message orcie.v1.SessionList.
 * Use `create(SessionListSchema)` to create a new message.
 */
export declare const SessionListSchema: GenMessage<SessionList, {
    jsonType: SessionListJson;
}>;
/**
 * GET /api/auth/methods: open, also signed out; nothing else is revealed. google is true only when a
 * client id and secret are both configured.
 *
 * @generated from message orcie.v1.AuthMethods
 */
export type AuthMethods = Message<"orcie.v1.AuthMethods"> & {
    /**
     * @generated from field: bool google = 1;
     */
    google: boolean;
};
/**
 * GET /api/auth/methods: open, also signed out; nothing else is revealed. google is true only when a
 * client id and secret are both configured.
 *
 * @generated from message orcie.v1.AuthMethods
 */
export type AuthMethodsJson = {
    /**
     * @generated from field: bool google = 1;
     */
    google?: boolean;
};
/**
 * Describes the message orcie.v1.AuthMethods.
 * Use `create(AuthMethodsSchema)` to create a new message.
 */
export declare const AuthMethodsSchema: GenMessage<AuthMethods, {
    jsonType: AuthMethodsJson;
}>;
/**
 * GET /api/settings/google (owner, 2FA): whether sign-in with Google is configured. The secret is
 * never returned.
 *
 * @generated from message orcie.v1.GoogleSettings
 */
export type GoogleSettings = Message<"orcie.v1.GoogleSettings"> & {
    /**
     * @generated from field: bool configured = 1;
     */
    configured: boolean;
    /**
     * @generated from field: optional string client_id = 2;
     */
    clientId?: string | undefined;
    /**
     * The address to register in the Google console as the authorized redirect URI.
     *
     * @generated from field: string redirect_uri = 3;
     */
    redirectUri: string;
};
/**
 * GET /api/settings/google (owner, 2FA): whether sign-in with Google is configured. The secret is
 * never returned.
 *
 * @generated from message orcie.v1.GoogleSettings
 */
export type GoogleSettingsJson = {
    /**
     * @generated from field: bool configured = 1;
     */
    configured?: boolean;
    /**
     * @generated from field: optional string client_id = 2;
     */
    clientId?: string;
    /**
     * The address to register in the Google console as the authorized redirect URI.
     *
     * @generated from field: string redirect_uri = 3;
     */
    redirectUri?: string;
};
/**
 * Describes the message orcie.v1.GoogleSettings.
 * Use `create(GoogleSettingsSchema)` to create a new message.
 */
export declare const GoogleSettingsSchema: GenMessage<GoogleSettings, {
    jsonType: GoogleSettingsJson;
}>;
/**
 * PUT /api/settings/google (owner, 2FA). Both fields, every time; stored in the credential store.
 *
 * @generated from message orcie.v1.GoogleSettingsUpdate
 */
export type GoogleSettingsUpdate = Message<"orcie.v1.GoogleSettingsUpdate"> & {
    /**
     * @generated from field: string client_id = 1;
     */
    clientId: string;
    /**
     * @generated from field: string client_secret = 2;
     */
    clientSecret: string;
};
/**
 * PUT /api/settings/google (owner, 2FA). Both fields, every time; stored in the credential store.
 *
 * @generated from message orcie.v1.GoogleSettingsUpdate
 */
export type GoogleSettingsUpdateJson = {
    /**
     * @generated from field: string client_id = 1;
     */
    clientId?: string;
    /**
     * @generated from field: string client_secret = 2;
     */
    clientSecret?: string;
};
/**
 * Describes the message orcie.v1.GoogleSettingsUpdate.
 * Use `create(GoogleSettingsUpdateSchema)` to create a new message.
 */
export declare const GoogleSettingsUpdateSchema: GenMessage<GoogleSettingsUpdate, {
    jsonType: GoogleSettingsUpdateJson;
}>;
/**
 * The fixed outcome a failed Google callback adds to its redirect to "/" (?signin=...). Never taken
 * from the request; no code on success.
 *
 * @generated from message orcie.v1.SigninOutcome
 */
export type SigninOutcome = Message<"orcie.v1.SigninOutcome"> & {
    /**
     * @generated from field: string signin = 1;
     */
    signin: string;
};
/**
 * The fixed outcome a failed Google callback adds to its redirect to "/" (?signin=...). Never taken
 * from the request; no code on success.
 *
 * @generated from message orcie.v1.SigninOutcome
 */
export type SigninOutcomeJson = {
    /**
     * @generated from field: string signin = 1;
     */
    signin?: string;
};
/**
 * Describes the message orcie.v1.SigninOutcome.
 * Use `create(SigninOutcomeSchema)` to create a new message.
 */
export declare const SigninOutcomeSchema: GenMessage<SigninOutcome, {
    jsonType: SigninOutcomeJson;
}>;
/**
 * Refusals on the people, session and settings routes, as {error}.
 * - pending (403): any route but the session, sign-out and auth methods, for a pending person.
 * - not_found (404): unknown id, or one the caller may not see.
 * - owner_record (409): the owner's own record cannot be changed.
 * - bad_request (400): a body that does not match.
 *
 * @generated from message orcie.v1.PeopleRefusal
 */
export type PeopleRefusal = Message<"orcie.v1.PeopleRefusal"> & {
    /**
     * @generated from field: string error = 1;
     */
    error: string;
};
/**
 * Refusals on the people, session and settings routes, as {error}.
 * - pending (403): any route but the session, sign-out and auth methods, for a pending person.
 * - not_found (404): unknown id, or one the caller may not see.
 * - owner_record (409): the owner's own record cannot be changed.
 * - bad_request (400): a body that does not match.
 *
 * @generated from message orcie.v1.PeopleRefusal
 */
export type PeopleRefusalJson = {
    /**
     * @generated from field: string error = 1;
     */
    error?: string;
};
/**
 * Describes the message orcie.v1.PeopleRefusal.
 * Use `create(PeopleRefusalSchema)` to create a new message.
 */
export declare const PeopleRefusalSchema: GenMessage<PeopleRefusal, {
    jsonType: PeopleRefusalJson;
}>;
