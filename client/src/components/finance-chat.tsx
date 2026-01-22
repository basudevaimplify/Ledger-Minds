import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, Bot, User, Loader2, CheckCircle, AlertCircle, FileText, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { FinanceChatMessage } from "@shared/schema";
import { ConfirmActionDialog } from "./confirm-action-dialog";

interface ParsedAction {
  type: string;
  data: Record<string, unknown>;
  description: string;
}

interface ParsedResponse {
  message: string;
  action?: ParsedAction;
  quickReplies?: string[];
  provenance?: string[];
}

function parseAIResponse(content: string): ParsedResponse {
  let message = content;
  let action: ParsedAction | undefined;
  let quickReplies: string[] | undefined;
  let provenance: string[] | undefined;
  
  // Parse ACTION block (use [\s\S] instead of 's' flag for compatibility)
  const actionMatch = content.match(/\[ACTION:([\s\S]*?)\]/);
  if (actionMatch) {
    try {
      action = JSON.parse(actionMatch[1]);
      message = message.replace(/\[ACTION:[\s\S]*?\]/, "").trim();
    } catch {}
  }
  
  // Parse QUICK_REPLIES block
  const quickMatch = content.match(/\[QUICK_REPLIES:([\s\S]*?)\]/);
  if (quickMatch) {
    try {
      quickReplies = JSON.parse(quickMatch[1]);
      message = message.replace(/\[QUICK_REPLIES:[\s\S]*?\]/, "").trim();
    } catch {}
  }
  
  // Parse PROVENANCE block
  const provMatch = content.match(/\[PROVENANCE:([\s\S]*?)\]/);
  if (provMatch) {
    try {
      provenance = JSON.parse(provMatch[1]);
      message = message.replace(/\[PROVENANCE:[\s\S]*?\]/, "").trim();
    } catch {}
  }
  
  return { message, action, quickReplies, provenance };
}

export function FinanceChat() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [pendingAction, setPendingAction] = useState<ParsedAction | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: messages = [], isLoading } = useQuery<FinanceChatMessage[]>({
    queryKey: ["/api/finance-chat"],
  });

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      setIsStreaming(true);
      setStreamingMessage("");
      
      const response = await fetch("/api/finance-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        credentials: "include",
      });

      if (!response.ok) throw new Error("Failed to send message");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let fullMessage = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullMessage += data.content;
                setStreamingMessage(fullMessage);
              }
              if (data.done) {
                const parsed = parseAIResponse(fullMessage);
                if (parsed.action) {
                  setPendingAction(parsed.action);
                }
              }
            } catch {}
          }
        }
      }

      return fullMessage;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance-chat"] });
    },
    onSettled: () => {
      setIsStreaming(false);
      setStreamingMessage("");
    },
  });

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    sendMessage.mutate(input);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickReply = (reply: string) => {
    if (isStreaming) return;
    sendMessage.mutate(reply);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingMessage]);

  const renderMessage = (msg: FinanceChatMessage) => {
    const isUser = msg.role === "user";
    const parsed = isUser ? { message: msg.content } : parseAIResponse(msg.content);

    return (
      <div
        key={msg.id}
        className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}
        data-testid={`chat-message-${msg.id}`}
      >
        <Avatar className={`h-8 w-8 ${isUser ? "bg-primary" : "bg-chart-1"}`}>
          <AvatarFallback className={isUser ? "bg-primary text-primary-foreground" : "bg-chart-1 text-white"}>
            {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          </AvatarFallback>
        </Avatar>
        <div className={`flex flex-col max-w-[80%] ${isUser ? "items-end" : ""}`}>
          <div
            className={`rounded-lg px-4 py-2 ${
              isUser
                ? "bg-primary text-primary-foreground"
                : "bg-card border border-card-border"
            }`}
          >
            <p className="text-sm whitespace-pre-wrap">{parsed.message}</p>
          </div>
          {!isUser && parsed.provenance && parsed.provenance.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              <span className="text-xs text-muted-foreground">Sources:</span>
              {parsed.provenance.map((source, i) => (
                <Badge key={i} variant="outline" className="text-xs font-normal" data-testid={`badge-provenance-${i}`}>
                  {source}
                </Badge>
              ))}
            </div>
          )}
          {!isUser && parsed.action && (
            <Card className="mt-2 border-chart-1/30 bg-chart-1/5">
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="secondary" className="text-xs">
                    {parsed.action.type.replace(/_/g, " ")}
                  </Badge>
                  <span className="text-xs text-muted-foreground">Pending Confirmation</span>
                </div>
                <p className="text-sm">{parsed.action.description}</p>
              </CardContent>
            </Card>
          )}
          {!isUser && parsed.quickReplies && parsed.quickReplies.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {parsed.quickReplies.map((reply, i) => (
                <Button
                  key={i}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleQuickReply(reply)}
                  disabled={isStreaming}
                  data-testid={`button-quick-reply-${i}`}
                >
                  <span className="font-mono mr-1.5 text-muted-foreground">{i + 1}</span>
                  {reply}
                </Button>
              ))}
            </div>
          )}
          <span className="text-xs text-muted-foreground mt-1">
            {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-chart-1 flex items-center justify-center">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="font-semibold">Finance AI Assistant</h2>
            <p className="text-xs text-muted-foreground">Ask about invoices, payments, budgets, and more</p>
          </div>
        </div>
      </div>

      <ScrollArea ref={scrollRef} className="flex-1 p-4">
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="h-16 w-16 rounded-full bg-chart-1/10 flex items-center justify-center mb-4">
                <Bot className="h-8 w-8 text-chart-1" />
              </div>
              <h3 className="font-semibold mb-2">Welcome to Finance AI</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-6">
                I can help you with invoicing, payments, budget tracking, reconciliation, and more.
                Just ask in natural language!
              </p>
              <div className="grid grid-cols-2 gap-2 w-full max-w-md">
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("Create a new invoice for $5,000")}
                  data-testid="button-quick-invoice"
                >
                  <FileText className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Create invoice</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("Record a payment received for $2,500")}
                  data-testid="button-quick-payment"
                >
                  <DollarSign className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Record payment</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("What's our budget variance?")}
                  data-testid="button-quick-budget"
                >
                  <CheckCircle className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Budget variance</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("Show pending approvals")}
                  data-testid="button-quick-approvals"
                >
                  <AlertCircle className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Pending approvals</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("What's the bank reconciliation status?")}
                  data-testid="button-quick-recon"
                >
                  <FileText className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Reconciliation status</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("What's the period close status?")}
                  data-testid="button-quick-close"
                >
                  <CheckCircle className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Close status</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("Generate a Profit & Loss statement")}
                  data-testid="button-quick-statement"
                >
                  <FileText className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Generate P&L</span>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto py-3"
                  onClick={() => setInput("Create a journal entry")}
                  data-testid="button-quick-journal"
                >
                  <DollarSign className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="text-sm">Journal entry</span>
                </Button>
              </div>
            </div>
          ) : (
            messages.map(renderMessage)
          )}
          {isStreaming && streamingMessage && (
            <div className="flex gap-3">
              <Avatar className="h-8 w-8 bg-chart-1">
                <AvatarFallback className="bg-chart-1 text-white">
                  <Bot className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col max-w-[80%]">
                <div className="rounded-lg px-4 py-2 bg-card border border-card-border">
                  <p className="text-sm whitespace-pre-wrap">{streamingMessage}</p>
                  <span className="inline-block w-2 h-4 bg-chart-1 animate-pulse ml-1" />
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="border-t border-border p-4">
        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about invoices, payments, budgets..."
            className="min-h-[44px] max-h-32 resize-none"
            disabled={isStreaming}
            data-testid="input-chat-message"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            size="icon"
            className="h-11 w-11 flex-shrink-0"
            data-testid="button-send-message"
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Press Enter to send. All actions require confirmation before posting.
        </p>
      </div>

      {pendingAction && (
        <ConfirmActionDialog
          action={pendingAction}
          open={!!pendingAction}
          onOpenChange={(open) => !open && setPendingAction(null)}
          onConfirm={() => {
            setPendingAction(null);
            queryClient.invalidateQueries();
          }}
        />
      )}
    </div>
  );
}
