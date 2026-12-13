let accounts = [];
let adminToken = sessionStorage.getItem("adminToken") || "";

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

    if (!adminToken) {
        showMessage("Your administrator session is missing. Please log in again.", true);
        window.location.replace("/admin-login");
        return false;
    }

    $("adminName").textContent = profile.ign.toUpperCase();
    return true;
}

async function adminRPC(functionName, parameters = {}) {
    const { data, error } = await supabaseClient.rpc(
        functionName,
        {
            p_admin_ign: adminIgn,
            p_admin_token: adminToken,
            ...parameters
        }
    );

    if (error) {
        console.error("Supabase RPC Error:", error);
        throw error;
    }

    if (!data?.success) {
        throw new Error(data?.message || "Operation failed.");
    }

    return data;
}

async function loadAccounts() {
    try {
        showMessage("Loading accounts...");

        const result = await adminRPC("admin_list_accounts");

        if (!Array.isArray(result.accounts)) {
            throw new Error("Invalid accounts response.");
        }

        accounts = result.accounts;

        $("totalAccounts").textContent = accounts.length;

        $("totalAdmins").textContent = accounts.filter(
            account => account.role === true
        ).length;

        $("registeredAccounts").textContent = accounts.filter(
            account => account.register !== null
        ).length;

        renderAccounts();
        showMessage("Accounts loaded successfully.");

    } catch (error) {
        console.error("ACCOUNT LOADING ERROR:", error);
        showMessage(error.message, true);
    }
}
async function resetAccountPassword(targetIgn) {
    openModal({
        title: "Reset Password",
        content: `
            <p>Are you sure you want to reset the password for
            <strong>${escapeHTML(targetIgn)}</strong>?</p>

            <div class="modal-warning">
                <strong>New Password:</strong>
                <span>123</span>
            </div>

            <p class="muted">
                The user will need to use this password on their next login.
            </p>
        `,
        confirmText: "Reset Password",
        danger: true,

        onConfirm: async () => {
            try {
                await adminRPC("admin_reset_password", {
                    p_target_ign: targetIgn
                });

                showToast(`Password for ${targetIgn} has been reset.`);
                await loadAccounts();

            } catch (error) {
                showToast(error.message, true);
                throw error;
            }
        }
    });
}
function renderAccounts() {
    const search = $("searchAccounts").value.trim().toLowerCase();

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
                            <button onclick="editAccount('${escapeHTML(account.ign)}')">EDIT IGN</button>
                            <button onclick="resetAccountPassword('${escapeHTML(account.ign)}')">RESET 123</button>
                            <button class="secondary"
                                onclick="changeAccountRole('${escapeHTML(account.ign)}', ${!isAdmin})">
                                ${isAdmin ? "DEMOTE" : "PROMOTE"}
                            </button>
                            <button class="action-delete"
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
    openModal({
        title: "Create Account",
        confirmText: "CREATE ACCOUNT",
        content: `
            <label>IN-GAME NAME</label>
            <input id="newIGN" placeholder="Enter IGN" maxlength="50">

            <label>INITIAL PASSWORD</label>
            <input id="newPassword" type="password" placeholder="Enter password">

            <label>ACCOUNT ROLE</label>
            <select id="newRole">
                <option value="false">Member</option>
                <option value="true">Administrator</option>
            </select>
        `,
        onConfirm: async () => {
            const ign = $("newIGN").value.trim();
            const password = $("newPassword").value;
            const role = $("newRole").value === "true";

            if (!ign || !password) {
                throw new Error("Please complete all fields.");
            }

            const result = await adminRPC("admin_create_account", {
                p_new_ign: ign,
                p_new_password: password,
                p_new_role: role
            });

            await loadAccounts();
            showToast(result.message || "Account created successfully.");
        }
    });
}

async function editAccount(oldIGN) {
    openModal({
        title: "Edit Account IGN",
        confirmText: "SAVE CHANGES",
        content: `
            <p>Change the in-game name for <strong>${escapeHTML(oldIGN)}</strong>.</p>
            <label>NEW IN-GAME NAME</label>
            <input id="editIGN" value="${escapeHTML(oldIGN)}" maxlength="50">
        `,
        onConfirm: async () => {
            const newIGN = $("editIGN").value.trim();

            if (!newIGN || newIGN === oldIGN) {
                throw new Error("Enter a different valid IGN.");
            }

            const result = await adminRPC("admin_edit_ign", {
                p_old_ign: oldIGN,
                p_new_ign: newIGN
            });

            await loadAccounts();
            showToast(result.message || "IGN updated.");
        }
    });
}

async function changeAccountRole(ign, newRole) {
    const action = newRole ? "Promote" : "Demote";

    openModal({
        title: `${action} Account`,
        confirmText: `CONFIRM ${action.toUpperCase()}`,
        content: `
            <p>Are you sure you want to ${action.toLowerCase()}</p>
            <strong>${escapeHTML(ign)}</strong>?
            <p>New role: <strong>${newRole ? "ADMINISTRATOR" : "MEMBER"}</strong></p>
        `,
        onConfirm: async () => {
            const result = await adminRPC("admin_set_account_role", {
                p_target_ign: ign,
                p_new_role: newRole
            });

            await loadAccounts();
            showToast(result.message || "Account role updated.");
        }
    });
}

async function changeAccountRole(ign, newRole) {
    if (!confirm(`${newRole ? "Promote" : "Demote"} ${ign}?`)) return;

    try {
        const result = await adminRPC("admin_set_account_role", {
            p_target_ign: ign,
            p_new_role: newRole
        });

        showMessage(result.message);
        await loadAccounts();
    } catch (error) {
        showMessage(error.message, true);
    }
}

async function deleteAccount(ign) {
    openModal({
        title: "Delete Account",
        confirmText: "DELETE PERMANENTLY",
        danger: true,
        content: `
            <p>You are about to permanently delete:</p>
            <strong>${escapeHTML(ign)}</strong>
            <p>This action cannot be undone.</p>
        `,
        onConfirm: async () => {
            const result = await adminRPC("admin_delete_account", {
                p_target_ign: ign
            });

            await loadAccounts();
            showToast(result.message || "Account deleted.");
        }
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    const allowed = await verifyPageAccess();
    if (!allowed) return;

    $("addAccountButton").addEventListener("click", addAccount);
    $("searchAccounts").addEventListener("input", renderAccounts);

    await loadAccounts();
});


// modal


function showToast(message, error = false) {
    const toast = document.createElement("div");
    toast.className = `toast ${error ? "error" : ""}`;
    toast.textContent = message;

    $("toastContainer").appendChild(toast);

    setTimeout(() => toast.remove(), 3500);
}

function closeModal() {
    $("modalOverlay").classList.remove("active");
}

function openModal({
    title,
    content,
    confirmText = "CONFIRM",
    danger = false,
    onConfirm
}) {
    $("modalTitle").textContent = title;
    $("modalContent").innerHTML = content;
    $("modalConfirm").textContent = confirmText;
    $("modalConfirm").classList.toggle("danger", danger);

    $("modalOverlay").classList.add("active");

    const confirmButton = $("modalConfirm");

    confirmButton.onclick = async () => {
        try {
            confirmButton.disabled = true;
            confirmButton.textContent = "PLEASE WAIT...";

            const shouldClose = await onConfirm();

            if (shouldClose !== false) closeModal();

        } catch (error) {
            showToast(error.message || "Something went wrong.", true);
        } finally {
            confirmButton.disabled = false;
            confirmButton.textContent = confirmText;
        }
    };
}

document.addEventListener("DOMContentLoaded", () => {
    $("modalClose").onclick = closeModal;
    $("modalCancel").onclick = closeModal;

    $("modalOverlay").addEventListener("click", event => {
        if (event.target === $("modalOverlay")) closeModal();
    });
});
