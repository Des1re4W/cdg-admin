const IDLE_TIMEOUT = 15 * 60 * 1000;

let idleTimer;

function logoutUser() {
    sessionStorage.removeItem("currentProfile");
    window.location.replace("login.html");
}

function resetIdleTimer() {
    clearTimeout(idleTimer);

    idleTimer = setTimeout(() => {
        logoutUser();
    }, IDLE_TIMEOUT);
}
[
    "mousemove",
    "mousedown",
    "keydown",
    "scroll",
    "touchstart",
    "click"
].forEach(event => {
    document.addEventListener(event, resetIdleTimer, {
        passive: true
    });
});

resetIdleTimer();
