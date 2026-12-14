export interface HostMcpTool {
    readonly name: string;
    readonly description: string;
    readonly inputSchema: Readonly<Record<string, unknown>>;
}
export declare const HOST_MCP_TOOLS: readonly HostMcpTool[];
