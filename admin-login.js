
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("adminLoginForm");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const ign = document.getElementById("ign").value.trim();
        const password = document.getElementById("password").value;

        const button = document.getElementById("loginButton");
        const message = document.getElementById("loginMessage");

        button.disabled = true;
        button.textContent = "VERIFYING ADMIN...";
        message.textContent = "";
        message.classList.remove("success");

        try {
            const { data, error } = await supabaseClient.rpc(
                "login_with_ign",
                {
                    p_ign: ign,
                    p_password: password
                }
            );

            if (error) throw error;

            if (!data?.success) {
                throw new Error(data?.message || "Login failed.");
            }

            // Only role TRUE can access admin dashboard
            if (data.profile?.role !== true) {
                const { data: session, error: sessionError } =
                    await supabaseClient.rpc("create_admin_session", {
                        p_admin_ign: data.profile.ign,
                        p_admin_password: password
                    });

                if (sessionError) throw sessionError;

                if (!session?.success || !session.token) {
                    throw new Error(
                        session?.message || "Could not create administrator session."
                    );
                }

                sessionStorage.setItem("adminToken", session.token);
                throw new Error("Access denied. Administrator account required.");
            }

            sessionStorage.setItem(
                "currentProfile",
                JSON.stringify(data.profile)
            );

            if (password === "123") {
                sessionStorage.setItem("mustChangePassword", "true");
                window.location.replace("/change-password");
                return;
            }

            sessionStorage.removeItem("mustChangePassword");
            window.location.replace("/admin");

        } catch (error) {
            message.textContent = error.message || "Login failed.";

            button.disabled = false;
            button.textContent = "ADMIN SIGN IN";
        }
    });
});
