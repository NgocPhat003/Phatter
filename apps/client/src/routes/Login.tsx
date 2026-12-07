import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  RegisterFormSchema,
  type RegisterFormDTO,
  LoginSchema,
  type LoginInput,
} from "@project-phatter/validation";
import { LogIn, UserPlus, ShieldAlert, Loader2, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { api } from "../lib/api";
import { useThemeStore } from "../store/useThemeStore";

import styles from "./Login.module.css";

interface LoginProps {
  onLoginSuccess: (username: string) => void;
}

export const Login = ({ onLoginSuccess }: LoginProps) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDarkMode = theme === "dark";

  // Separate, fully-typed React Hook Form instances backed by shared Zod schemas
  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const registerForm = useForm<RegisterFormDTO>({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const isSubmitting =
    loginForm.formState.isSubmitting ||
    registerForm.formState.isSubmitting ||
    guestLoading;

  // Check URL parameters for OAuth errors
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("auth_error");
    if (authError) {
      setError(authError);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleSignIn = async (data: LoginInput) => {
    setError(null);

    try {
      const res = await api.post("/auth/login", data);
      onLoginSuccess(res.data.user.username);
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          "Invalid username/email or password. Please try again."
      );
    }
  };

  const handleRegister = async (data: RegisterFormDTO) => {
    setError(null);

    // Strip client-only confirmPassword before sending wire payload to API
    const { confirmPassword: _, ...apiPayload } = data;

    try {
      const res = await api.post("/auth/register", apiPayload);
      onLoginSuccess(res.data.user.username);
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          "Registration failed. Username or email may already be in use."
      );
    }
  };

  const handleSocialLogin = (provider: "github" | "google") => {
    const serverUrl =
      import.meta.env.VITE_SERVER_URL ||
      import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") ||
      "http://localhost:3000";
    window.location.href = `${serverUrl.replace(/\/api\/?$/, "")}/api/auth/${provider}`;
  };

  const handleGuestBypass = async () => {
    setGuestLoading(true);
    setError(null);

    try {
      const res = await api.post("/auth/guest");
      onLoginSuccess(res.data.user.username);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to initialize guest session.");
    } finally {
      setGuestLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegisterMode(!isRegisterMode);
    setError(null);
    loginForm.reset();
    registerForm.reset();
  };

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.themeToggleBtn}
        onClick={toggleTheme}
        title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        aria-pressed={isDarkMode}
      >
        {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
        <span>{isDarkMode ? "Light" : "Dark"}</span>
      </button>

      <div className={styles.authCard}>
        <div className={styles.header}>
          <h1 className={styles.title}>Phatter</h1>
          <p className={styles.subtitle}>
            {isRegisterMode ? "Create your account" : "Connect with what's happening"}
          </p>
        </div>

        {error && (
          <div className={styles.errorBanner} role="alert" data-testid="auth-error">
            {error}
          </div>
        )}

        {/* Social Access Section (GitHub & Google) */}
        <div className={styles.socialGroup}>
          <button
            type="button"
            className={styles.socialBtn}
            onClick={() => handleSocialLogin("github")}
            data-testid="oauth-github"
            disabled={isSubmitting}
          >
            {/* GitHub SVG */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span>Continue with GitHub</span>
          </button>

          <button
            type="button"
            className={styles.socialBtn}
            onClick={() => handleSocialLogin("google")}
            data-testid="oauth-google"
            disabled={isSubmitting}
          >
            {/* Google SVG */}
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google / Gmail</span>
          </button>
        </div>

        <div className={styles.divider}>
          <span className={styles.dividerText}>or continue with email</span>
        </div>

        {/* Form: Sign In vs Sign Up */}
        {isRegisterMode ? (
          <form
            className={styles.form}
            onSubmit={registerForm.handleSubmit(handleRegister)}
            data-testid="register-form"
            noValidate
          >
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Username</label>
              <input
                type="text"
                className={`${styles.input} ${
                  registerForm.formState.errors.username ? styles.inputError : ""
                }`}
                {...registerForm.register("username")}
                disabled={isSubmitting}
                placeholder="e.g. alex_phatter"
                autoComplete="username"
              />
              {registerForm.formState.errors.username && (
                <span className={styles.fieldError}>
                  {registerForm.formState.errors.username.message}
                </span>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Email Address</label>
              <input
                type="email"
                className={`${styles.input} ${
                  registerForm.formState.errors.email ? styles.inputError : ""
                }`}
                {...registerForm.register("email")}
                disabled={isSubmitting}
                placeholder="alex@example.com"
                autoComplete="email"
              />
              {registerForm.formState.errors.email && (
                <span className={styles.fieldError}>
                  {registerForm.formState.errors.email.message}
                </span>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Password</label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showPassword ? "text" : "password"}
                  className={`${styles.input} ${styles.passwordInput} ${
                    registerForm.formState.errors.password ? styles.inputError : ""
                  }`}
                  {...registerForm.register("password")}
                  disabled={isSubmitting}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className={styles.eyeToggleBtn}
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {registerForm.formState.errors.password && (
                <span className={styles.fieldError}>
                  {registerForm.formState.errors.password.message}
                </span>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Confirm Password</label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  className={`${styles.input} ${styles.passwordInput} ${
                    registerForm.formState.errors.confirmPassword ? styles.inputError : ""
                  }`}
                  {...registerForm.register("confirmPassword")}
                  disabled={isSubmitting}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className={styles.eyeToggleBtn}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {registerForm.formState.errors.confirmPassword && (
                <span className={styles.fieldError}>
                  {registerForm.formState.errors.confirmPassword.message}
                </span>
              )}
            </div>

            <button
              type="submit"
              className={styles.signInBtn}
              disabled={isSubmitting}
              data-testid="register-submit"
            >
              {isSubmitting ? (
                <Loader2 size={18} className={styles.spinIcon} />
              ) : (
                <UserPlus size={18} />
              )}
              <span>{isSubmitting ? "Creating Account..." : "Create Account"}</span>
            </button>
          </form>
        ) : (
          <form
            className={styles.form}
            onSubmit={loginForm.handleSubmit(handleSignIn)}
            data-testid="login-form"
            noValidate
          >
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Username or Email</label>
              <input
                type="text"
                className={`${styles.input} ${
                  loginForm.formState.errors.identifier ? styles.inputError : ""
                }`}
                {...loginForm.register("identifier")}
                disabled={isSubmitting}
                placeholder="Enter your username or email"
                autoComplete="username"
              />
              {loginForm.formState.errors.identifier && (
                <span className={styles.fieldError}>
                  {loginForm.formState.errors.identifier.message}
                </span>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Password</label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showPassword ? "text" : "password"}
                  className={`${styles.input} ${styles.passwordInput} ${
                    loginForm.formState.errors.password ? styles.inputError : ""
                  }`}
                  {...loginForm.register("password")}
                  disabled={isSubmitting}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className={styles.eyeToggleBtn}
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {loginForm.formState.errors.password && (
                <span className={styles.fieldError}>
                  {loginForm.formState.errors.password.message}
                </span>
              )}
            </div>

            <button
              type="submit"
              className={styles.signInBtn}
              disabled={isSubmitting}
              data-testid="login-submit"
            >
              {isSubmitting ? (
                <Loader2 size={18} className={styles.spinIcon} />
              ) : (
                <LogIn size={18} />
              )}
              <span>{isSubmitting ? "Signing In..." : "Sign In"}</span>
            </button>
          </form>
        )}

        <div className={styles.divider}>
          <span className={styles.dividerText}>Instant Sandbox</span>
        </div>

        <button
          type="button"
          className={styles.guestBtn}
          onClick={handleGuestBypass}
          data-testid="guest-signin"
          disabled={isSubmitting}
        >
          {guestLoading ? (
            <Loader2 size={18} className={styles.spinIcon} />
          ) : (
            <ShieldAlert size={18} />
          )}
          <span>Guest Sign-In (Instant Sandbox)</span>
        </button>

        <p className={styles.footerText}>
          {isRegisterMode ? "Already have an account?" : "Don't have an account?"}
          <button
            type="button"
            className={styles.registerLink}
            onClick={toggleMode}
            data-testid="auth-mode-toggle"
          >
            {isRegisterMode ? "Sign In" : "Register"}
          </button>
        </p>
      </div>
    </div>
  );
};