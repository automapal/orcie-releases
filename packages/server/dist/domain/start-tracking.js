export function trackStarts(inner) {
    const failed = new Set();
    const watch = (agentId, p) => p.then((v) => { failed.delete(agentId); return v; }, (e) => { failed.add(agentId); throw e; });
    const containers = new Proxy(inner, {
        get(target, prop, receiver) {
            if (prop === "ensure")
                return (agentId) => watch(agentId, target.ensure(agentId));
            if (prop === "recreate")
                return (agentId) => watch(agentId, target.recreate(agentId));
            if (prop === "retire" || prop === "halt") {
                return (agentId) => { failed.delete(agentId); return target[prop](agentId); };
            }
            const v = Reflect.get(target, prop, receiver);
            return typeof v === "function" ? v.bind(target) : v;
        },
    });
    return { containers, failed: () => [...failed] };
}
