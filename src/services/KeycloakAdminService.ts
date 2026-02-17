import axios from 'axios';
import * as querystring from 'querystring';

// IMPORTANT: Use the Docker service name 'keycloak' for internal network calls
const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL;
const REALM = process.env.KEYCLOAK_REALM;
const TOKEN_URL = `${KEYCLOAK_BASE_URL}/realms/${REALM}/protocol/openid-connect/token`;
const USERS_API_URL = `${KEYCLOAK_BASE_URL}/admin/realms/${REALM}/users`;

// Defines the base structure for all signup payloads
export interface SignupPayload {
    username: string;
    email: string;
    password: string;
    fullname: string;
    mobileNumber: string;
    role: string;
    // Optional/Role-specific attributes to be stored in Keycloak attributes
    universityId?: string;
    collegeId?: string;
    departmentId?: string;
    courseId?: string;
    year?: number;
}

/**
 * Helper to get the Service Account Access Token (required for Admin API calls)
 * This uses the Client Credentials Grant.
 */
async function getAdminAccessToken(): Promise<string> {
    // Use client_credentials grant for service-to-service communication
    const data = querystring.stringify({
        grant_type: 'client_credentials',
        client_id: process.env.KEYCLOAK_CLIENT_ID,
        client_secret: process.env.KEYCLOAK_CLIENT_SECRET,
    });

    const response = await axios.post(TOKEN_URL, data, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    return response.data.access_token;
}

/**
 * Helper to assign a client-level role to a user
 * @param adminToken - The service account token with 'manage-users' role.
 * @param userId - The ID of the user to modify.
 * @param roleName - The client role name to assign (e.g., 'university_admin').
 */
async function assignClientRole(adminToken: string, userId: string, roleName: string): Promise<void> {
    const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;

    // 1. Get the Client's UUID (Keycloak internal ID, not the client_id string)
    const clientsUrl = `${KEYCLOAK_BASE_URL}/admin/realms/${REALM}/clients?clientId=${CLIENT_ID}`;
    const clientsResponse = await axios.get(clientsUrl, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
    });

    if (!clientsResponse.data || clientsResponse.data.length === 0) {
        throw new Error(`Client with clientId ${CLIENT_ID} not found`);
    }

    const clientUuid = clientsResponse.data[0].id;

    // 2. Get the Client Role's ID
    const getRoleUrl = `${KEYCLOAK_BASE_URL}/admin/realms/${REALM}/clients/${clientUuid}/roles/${roleName}`;
    const roleResponse = await axios.get(getRoleUrl, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const role = roleResponse.data;

    // 3. Assign the Client Role to the user via POST request
    const roleUrl = `${KEYCLOAK_BASE_URL}/admin/realms/${REALM}/users/${userId}/role-mappings/clients/${clientUuid}`;
    await axios.post(roleUrl, [
        { id: role.id, name: role.name } // Payload structure for role assignment
    ], {
        headers: { 'Authorization': `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    });
}

/**
 * Main service class for Keycloak operations
 */
export class KeycloakAdminService {
    /**
     * Creates a user in Keycloak, sets custom attributes, and assigns the role.
     * @param payload User data including authentication and custom fields.
     * @param enabled Whether the user should be enabled immediately (default: false)
     * @returns The Keycloak user ID
     */
    public async createUser(payload: SignupPayload, enabled: boolean = false): Promise<string> {
        try {
            // Step 1: Get the Service Account Token
            const adminToken = await getAdminAccessToken();

            // Dynamically build the attributes object based on the provided payload fields
            // Keycloak expects an array of strings for each attribute value.
            const attributes: { [key: string]: string[] } = {
                fullname: [payload.fullname],
                mobile_number: [payload.mobileNumber],
                app_role: [payload.role], // Store the primary role as an attribute for easy reference
            };

            if (payload.universityId) attributes.university_id = [payload.universityId];
            if (payload.collegeId) attributes.college_id = [payload.collegeId];
            if (payload.departmentId) attributes.department_id = [payload.departmentId];
            // Year is a number, convert to string
            if (payload.year) attributes.year = [payload.year.toString()];


            // Step 2: Prepare the User Representation object
            const userRepresentation = {
                username: payload.email, // Use email as the Keycloak username
                email: payload.email,
                emailVerified: true, // Mark email as verified to avoid required actions
                enabled: enabled, // User is enabled only if approved or super_admin
                requiredActions: [], // Explicitly set no required actions
                attributes: attributes, // Attach custom attributes
                // Set initial password credentials
                credentials: [{
                    type: 'password',
                    value: payload.password,
                    temporary: false, // User does not have to change password immediately
                }],
            };

            // Step 3: Create the User via Keycloak Admin API
            const userCreationResponse = await axios.post(USERS_API_URL, userRepresentation, {
                headers: {
                    'Authorization': `Bearer ${adminToken}`,
                    'Content-Type': 'application/json',
                },
            });

            // Keycloak returns the user ID in the 'Location' header upon 201 creation
            const locationHeader = userCreationResponse.headers['location'];
            const userId = locationHeader ? locationHeader.split('/').pop() : null;

            if (!userId) {
                // This should ideally not happen if creation succeeded
                throw new Error('Could not retrieve user ID after creation. Check Keycloak logs.');
            }

            // Step 4: Assign the Client Role (e.g., 'university_admin')
            // The role name must exist as a Client Role in Keycloak
            await assignClientRole(adminToken, userId, payload.role);

            return userId;
        } catch (error) {
            console.error('KeycloakAdminService.createUser error:', error);
            throw error;
        }
    }

    /**
     * Enables a user in Keycloak (allows them to login)
     * @param keycloakUserId The Keycloak user ID
     */
    public async enableUser(keycloakUserId: string): Promise<void> {
        const adminToken = await getAdminAccessToken();
        const userUrl = `${USERS_API_URL}/${keycloakUserId}`;

        await axios.put(userUrl, { enabled: true }, {
            headers: {
                'Authorization': `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
            },
        });
    }

    /**
     * Disables a user in Keycloak (prevents login)
     * @param keycloakUserId The Keycloak user ID
     */
    public async disableUser(keycloakUserId: string): Promise<void> {
        const adminToken = await getAdminAccessToken();
        const userUrl = `${USERS_API_URL}/${keycloakUserId}`;

        await axios.put(userUrl, { enabled: false }, {
            headers: {
                'Authorization': `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
            },
        });
    }

    /**
     * Updates a user's email in Keycloak
     * @param keycloakUserId The Keycloak user ID
     * @param newEmail The new email address
     */
    public async updateUserEmail(keycloakUserId: string, newEmail: string): Promise<void> {
        const adminToken = await getAdminAccessToken();
        const userUrl = `${USERS_API_URL}/${keycloakUserId}`;

        await axios.put(userUrl, {
            email: newEmail,
            username: newEmail // Also update username to match
        }, {
            headers: {
                'Authorization': `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
            },
        });
    }

    /**
     * Deletes a user from Keycloak
     * @param keycloakUserId The Keycloak user ID
     */
    public async deleteUser(keycloakUserId: string): Promise<void> {
        const adminToken = await getAdminAccessToken();
        const userUrl = `${USERS_API_URL}/${keycloakUserId}`;

        await axios.delete(userUrl, {
            headers: {
                'Authorization': `Bearer ${adminToken}`,
            },
        });
    }

    /**
 * Sends execute-actions email to user (e.g. Reset Password)
 * @param keycloakUserId The Keycloak user ID
 * @param actions List of required actions (default: UPDATE_PASSWORD)
 */
    public async executeActionsEmail(
        keycloakUserId: string,
        actions: string[] = ["UPDATE_PASSWORD"]
    ): Promise<void> {
        const adminToken = await getAdminAccessToken();

        const url = `${KEYCLOAK_BASE_URL}/admin/realms/${REALM}/users/${keycloakUserId}/execute-actions-email`;

        await axios.put(
            url,
            JSON.stringify(actions),
            {
                headers: {
                    Authorization: `Bearer ${adminToken}`,
                    "Content-Type": "application/json",
                },
                params: {
                    lifespan: 3600,
                },
            }
        );
    }

    public async createBulkUploadUser(payload: SignupPayload, enabled: boolean = false): Promise<string> {
        try {
            const adminToken = await getAdminAccessToken();

            const attributes: { [key: string]: string[] } = {
                fullname: [payload.fullname],
                mobile_number: [payload.mobileNumber],
                app_role: [payload.role],
            };

            if (payload.universityId) attributes.university_id = [payload.universityId];
            if (payload.collegeId) attributes.college_id = [payload.collegeId];
            if (payload.departmentId) attributes.department_id = [payload.departmentId];
            if (payload.year) attributes.year = [payload.year.toString()];

            const userRepresentation: any = {
                username: payload.email,
                email: payload.email,
                emailVerified: true,
                enabled: enabled,
                attributes,
            };

            const response = await axios.post(USERS_API_URL, userRepresentation, {
                headers: {
                    Authorization: `Bearer ${adminToken}`,
                    "Content-Type": "application/json",
                },
            });

            const locationHeader = response.headers["location"];
            const userId = locationHeader?.split("/").pop();

            if (!userId) {
                throw new Error("Failed to fetch Keycloak userId");
            }

            await assignClientRole(adminToken, userId, payload.role);

            return userId;
        } catch (error) {
            console.error("KeycloakAdminService.createUser error:", error);
            throw error;
        }
    }
}
