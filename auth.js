const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const ign = document.getElementById("ign").value.trim();
        const password = document.getElementById("password").value;

        const button = document.getElementById("loginButton");
        const message = document.getElementById("loginMessage");

        button.disabled = true;
        button.textContent = "AUTHENTICATING...";
        message.textContent = "";

        try {
            const { data, error } = await supabaseClient.rpc(
                "login_with_ign",
                {
                    p_ign: ign,
                    p_password: password
                }
            );

            if (error) throw error;

            if (!data || !data.success) {
                throw new Error(data?.message || "Login failed.");
            }

            sessionStorage.setItem(
                "currentProfile",
                JSON.stringify(data.profile)
            );

            // FORCE PASSWORD CHANGE IF DEFAULT PASSWORD IS USED
            if (password === "123") {
                sessionStorage.setItem("mustChangePassword", "true");
                window.location.replace("/change-password");
                return;
            }

            sessionStorage.removeItem("mustChangePassword");
            window.location.replace("/index");

        } catch (error) {
            message.textContent = error.message || "Login failed.";

            button.disabled = false;
            button.textContent = "SIGN IN";
        }
    });
}


// GET CURRENT USER
function getCurrentProfile() {
    try {
        return JSON.parse(
            sessionStorage.getItem("currentProfile")
        );
    } catch {
        return null;
    }
}


// REQUIRE LOGIN
async function requireAuth() {
    document.body.style.visibility = "hidden";

    const profile = getCurrentProfile();

    if (!profile) {
        window.location.replace("/login");
        return null;
    }

    if (sessionStorage.getItem("mustChangePassword") === "true") {
        window.location.replace("/change-password");
        return null;
    }

    window.currentProfile = profile;
    document.body.style.visibility = "visible";

    return profile;
}


// CHECK ADMIN
function isAdmin() {
    return window.currentProfile?.role === true;
}


// CHECK MEMBER
function isMember() {
    return window.currentProfile?.role === false;
}


// LOGOUT
function logout() {
    sessionStorage.removeItem("currentProfile");
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("mustChangePassword");
    window.location.replace("/admin-login.html");
}
window.logout = logout;