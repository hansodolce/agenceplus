interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary/10 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-primary rounded-xl p-2.5">
              <img
                src="/pwa-icon.svg"
                alt="Logo AgencePlus"
                className="h-7 w-7 rounded-lg"
              />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">AgencePlus</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Gestion locative simplifiée
          </p>
        </div>
        <div className="bg-card border rounded-xl shadow-lg p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
