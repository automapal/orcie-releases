export function createBrowserOffNotice(d) {
    const noticed = new Set();
    return (agentId, off) => {
        if (!off) {
            noticed.delete(agentId);
            return;
        }
        d.audit.record({ kind: "browser.off", agentId, detail: `${off.code}; sidecar ${off.removal}` }, d.clock.now());
        if (noticed.has(agentId))
            return;
        const a = d.store.agent(agentId);
        if (!a)
            return;
        noticed.add(agentId);
        const why = off.code === "wrong_profile"
            ? "its browser's security profile isn't loaded (wrong_profile). On the computer Orcie runs on, run `orcie up`: with Colima it loads the profile (it asks you once first). Docker Desktop and OrbStack can't run the browser; it needs Colima. Then turn the browser on again."
            : "its browser stopped right after starting (browser_start_failed). Check the browser container's log, then turn the browser on again.";
        d.store.append({ conversationId: a.dmId, senderId: "system", senderName: "System", senderRole: "system", text: `${a.name} is working without its browser: ${why}` });
    };
}
