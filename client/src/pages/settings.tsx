import { Settings as SettingsIcon, User, Shield, Bell, Building2, CreditCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/use-auth";

export default function Settings() {
  const { user } = useAuth();

  return (
    <div className="p-6 space-y-6" data-testid="page-settings">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Profile</CardTitle>
            </div>
            <CardDescription>Your account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-muted-foreground text-xs">Name</Label>
              <p className="font-medium">{user?.firstName} {user?.lastName}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Email</Label>
              <p className="font-medium">{user?.email || "Not set"}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Role</Label>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="default">Finance Admin</Badge>
              </div>
            </div>
            <Button variant="outline" className="w-full" data-testid="button-edit-profile">
              Edit Profile
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Security</CardTitle>
            </div>
            <CardDescription>Authentication and access settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Two-Factor Authentication</p>
                <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
              </div>
              <Switch data-testid="switch-2fa" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Session Timeout</p>
                <p className="text-sm text-muted-foreground">Auto-logout after inactivity</p>
              </div>
              <Badge variant="outline">30 min</Badge>
            </div>
            <Button variant="outline" className="w-full" data-testid="button-security-settings">
              Security Settings
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Notifications</CardTitle>
            </div>
            <CardDescription>Configure alert preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Approval Requests</p>
                <p className="text-sm text-muted-foreground">When items need your approval</p>
              </div>
              <Switch defaultChecked data-testid="switch-notify-approvals" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Budget Alerts</p>
                <p className="text-sm text-muted-foreground">When budgets exceed thresholds</p>
              </div>
              <Switch defaultChecked data-testid="switch-notify-budget" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Period Close Reminders</p>
                <p className="text-sm text-muted-foreground">Close checklist notifications</p>
              </div>
              <Switch defaultChecked data-testid="switch-notify-close" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Organization</CardTitle>
            </div>
            <CardDescription>Company and team settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-muted-foreground text-xs">Company Name</Label>
              <p className="font-medium">Acme Corp</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Fiscal Year</Label>
              <p className="font-medium">January - December</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Base Currency</Label>
              <p className="font-medium">USD ($)</p>
            </div>
            <Button variant="outline" className="w-full" data-testid="button-org-settings">
              Organization Settings
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">System Preferences</CardTitle>
          </div>
          <CardDescription>Application behavior settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Confirm Before Write</p>
                <p className="text-sm text-muted-foreground">Always confirm before posting transactions</p>
              </div>
              <Switch defaultChecked data-testid="switch-confirm-write" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">AI Suggestions</p>
                <p className="text-sm text-muted-foreground">Show AI-powered recommendations</p>
              </div>
              <Switch defaultChecked data-testid="switch-ai-suggestions" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Auto-Match Payments</p>
                <p className="text-sm text-muted-foreground">Automatically match bank transactions</p>
              </div>
              <Switch defaultChecked data-testid="switch-auto-match" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Audit Trail</p>
                <p className="text-sm text-muted-foreground">Log all actions for compliance</p>
              </div>
              <Switch defaultChecked disabled data-testid="switch-audit" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
