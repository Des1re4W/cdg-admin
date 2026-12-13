
let adminPassword = "";
let accounts = [];

const adminIgn = (() => {
    try {
        return JSON.parse(
            sessionStorage.getItem("currentProfile") || "null"
        )?.ign || "";
    } catch {
        return "";
    }
})();

const $ = id => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showMessage(message, error = false) {
    $("statusMessage").textContent = message;
    $("statusMessage").classList.toggle("error", error);
}

async function verifyPageAccess() {
    const profile = await requireAuth();

    if (!profile) return false;

    if (profile.role !== true) {
        alert("Administrator access required.");
        window.location.replace("/index");
        return false;
    }

    $("adminName").textContent = profile.ign.toUpperCase();
    return true;
}

async function getAdminPassword() {
    if (adminPassword) {
        return adminPassword;
    }

    const password = prompt("Enter your administrator password:");

    if (!password || !password.trim()) {
        return null;
    }

    adminPassword = password;
    return adminPassword;
}

async function adminRPC(functionName, parameters = {}) {
    const password = await getAdminPassword();

    if (!password) {
        throw new Error("Administrator password is required.");
    }

    console.log("Calling RPC:", functionName);

    const { data, error } = await supabaseClient.rpc(
        functionName,
        {
            p_admin_ign: adminIgn,
            p_admin_password: password,
            ...parameters
        }
    );

    if (error) {
        console.error("Supabase RPC Error:", error);
        throw error;
    }

    console.log("RPC Response:", data);

    if (!data?.success) {
        if (data?.message === "Administrator verification failed.") {
            adminPassword = "";
        }

        throw new Error(data?.message || "Operation failed.");
    }

    return data;
}

async function loadAccounts() {
    try {
        showMessage("Loading accounts...");

        console.log("=== ADMIN ACCOUNT DEBUG ===");
        console.log("Admin IGN:", adminIgn);
        console.log("Current Profile:", sessionStorage.getItem("currentProfile"));
        console.log("Supabase Client:", supabaseClient);

        if (!adminIgn) {
            throw new Error("Admin IGN not found. Please log in again.");
        }

        if (!supabaseClient) {
            throw new Error("Supabase client is not initialized.");
        }

        const result = await adminRPC("admin_list_accounts");

        console.log("RPC Result:", result);

        if (!result) {
            throw new Error("No response from admin_list_accounts.");
        }

        if (!Array.isArray(result.accounts)) {
            console.error("Invalid accounts response:", result);
            throw new Error("RPC did not return an accounts array.");
        }

        accounts = result.accounts;

        $("totalAccounts").textContent = accounts.length;

        $("totalAdmins").textContent = accounts.filter(
            account => account.role === true
        ).length;

        $("registeredAccounts").textContent = accounts.filter(
            account => account.register === true
        ).length;

        renderAccounts();

        showMessage("Accounts loaded successfully.");

    } catch (error) {
        console.error("ACCOUNT LOADING ERROR:", error);
        showMessage(error.message || "Failed to load accounts.", true);
    }
}

function renderAccounts() {
    const search = $("searchAccounts").value
        .trim()
        .toLowerCase();

    const filtered = accounts.filter(account =>
        account.ign.toLowerCase().includes(search)
    );

    $("accountTable").innerHTML = filtered.length
        ? filtered.map(account => {
            const isAdmin = account.role === true;

            const registration = account.register
                ? `Party ${account.register_party ?? "-"} / Slot ${account.register_slot ?? "-"}`
                : "Not registered";

            return `
                <tr>
                    <td><strong>${escapeHTML(account.ign)}</strong></td>

                    <td class="${isAdmin ? "role-admin" : "role-member"}">
                        ${isAdmin ? "ADMIN" : "MEMBER"}
                    </td>

                    <td>${escapeHTML(registration)}</td>

                    <td>
                        <div class="actions">
                            <button
                                onclick="editAccount('${escapeHTML(account.ign)}')">
                                EDIT IGN
                            </button>

                            <button
                                onclick="resetAccountPassword('${escapeHTML(account.ign)}')">
                                RESET 123
                            </button>

                            <button
                                class="secondary"
                                onclick="changeAccountRole('${escapeHTML(account.ign)}', ${!isAdmin})">
                                ${isAdmin ? "DEMOTE" : "PROMOTE"}
                            </button>

                            <button
                                class="action-delete"
                                onclick="deleteAccount('${escapeHTML(account.ign)}')">
                                DELETE
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("")
        : `<tr><td colspan="4">No accounts found.</td></tr>`;
}

async function addAccount() {
    const ign = prompt("Enter the new account IGN:");

    if (!ign || !ign.trim()) return;

    const password = prompt("Enter the initial password:");

    if (!password) return;

    const makeAdmin = confirm(
        "Should this account have administrator privileges?\n\nOK = Admin\nCancel = Member"
    );

    try {
        const result = await adminRPC(
            "admin_create_account",
            {
                p_new_ign: ign.trim(),
                p_new_password: password,
                p_new_role: makeAdmin
            }
        );

        showMessage(result.message);
        await loadAccounts();

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function editAccount(oldIGN) {
    const newIGN = prompt(
        "Enter the new IGN:",
        oldIGN
    );

    if (!newIGN || newIGN.trim() === oldIGN) return;

    try {
        const result = await adminRPC(
            "admin_edit_ign",
            {
                p_old_ign: oldIGN,
                p_new_ign: newIGN.trim()
            }
        );

        showMessage(result.message);
        await loadAccounts();

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function resetAccountPassword(ign) {
    if (!confirm(
        `Reset ${ign}'s password to 123?`
    )) return;

    try {
        const result = await adminRPC(
            "admin_reset_password",
            {
                p_target_ign: ign
            }
        );

        showMessage(result.message);

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function changeAccountRole(ign, newRole) {
    if (!confirm(
        `${newRole ? "Promote" : "Demote"} ${ign}?`
    )) return;

    try {
        const result = await adminRPC(
            "admin_set_account_role",
            {
                p_target_ign: ign,
                p_new_role: newRole
            }
        );

        showMessage(result.message);
        await loadAccounts();

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function deleteAccount(ign) {
    if (!confirm(
        `Permanently delete ${ign}?\n\nThis action cannot be undone.`
    )) return;

    try {
        const result = await adminRPC(
            "admin_delete_account",
            {
                p_target_ign: ign
            }
        );

        showMessage(result.message);
        await loadAccounts();

    } catch (error) {
        showMessage(error.message, true);
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    const allowed = await verifyPageAccess();

    if (!allowed) return;

    $("addAccountButton").addEventListener(
        "click",
        addAccount
    );

    $("searchAccounts").addEventListener(
        "input",
        renderAccounts
    );

    await loadAccounts();
});
