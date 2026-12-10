"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { registerUser } from "@/actions/register";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GoogleSigninButton from "../button/google-sign-in-button";
import FacebookSigninButton from "../button/facebook-sign-in-button";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const authInputClass =
  "h-12 rounded-xl border-[#4A3525]/20 bg-white text-[#2B211B] placeholder:text-[#8A7B6F] focus-visible:border-[#4A3525] focus-visible:ring-[#4A3525]/20 dark:border-white/15 dark:bg-[#17130F] dark:text-[#FAF7F2] dark:placeholder:text-[#9E9184] dark:focus-visible:border-[#D8C7AD] dark:focus-visible:ring-[#D8C7AD]/20";

const SignupForm = () => {
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    countryCode: "+977",
    phone: "",
    email: "",
    password: "",
  });

  const router = useRouter();

  const handleInputChange = (field: string, value: string) => {
    setErrors({});
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    try {
      const form = new FormData(e.currentTarget);
      form.set("countryCode", formData.countryCode);
      // Automatically enforce role as customer
      form.set("role", "customer");

      const result = await registerUser(form);

      setLoading(false);

      if (!result.success) {
        if (result.errors) {
          setErrors(result.errors);
        } else {
          toast.error(result.message || "Something went wrong");
        }
      } else {
        setErrors({});
        toast.success(result.message ?? "Account created successfully");
        setTimeout(() => {
          router.push("/login");
        }, 500);
      }
    } catch (err) {
      setLoading(false);
      toast.error("Unexpected error occurred");
      console.error(err);
    }
  };

  return (
    <div className="w-full space-y-6 rounded-3xl border border-[#4A3525]/10 bg-white p-6 text-[#2B211B] shadow-xl shadow-[#4A3525]/10 sm:p-9 dark:border-white/10 dark:bg-[#211B17] dark:text-[#FAF7F2]">
        <div className="mb-6 text-center">
          <h1 className="mb-2 font-cinzel text-3xl font-semibold tracking-wide text-[#4A3525] dark:text-[#F1E6D8]">
            Create an account
          </h1>
          <p className="text-sm text-[#6B5A4D] dark:text-[#C7B9AA]">
            Join Alena Collection and discover your next favorite look
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {["firstName", "lastName"].map((field) => (
              <div key={field}>
                <Label className="block text-sm font-semibold mb-1 capitalize">
                  {field.replace(/([A-Z])/g, " $1")}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  name={field}
                  type="text"
                  placeholder={field === "firstName" ? "Alena" : "Maharjan"}
                  value={formData[field as keyof typeof formData] || ""}
                  onChange={(e) => handleInputChange(field, e.target.value)}
                  className={`${authInputClass} ${
                    errors[field]
                      ? "border-destructive border-2 focus-visible:border-destructive"
                      : ""
                  }`}
                />
                <p className="text-xs mt-1 h-4 text-red-700 dark:text-destructive">
                  {errors[field]}
                </p>
              </div>
            ))}
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label htmlFor="phone">
              Phone Number <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select
                value={formData.countryCode || "+977"}
                onValueChange={(value) =>
                  handleInputChange("countryCode", value)
                }
              >
                <SelectTrigger
                  aria-label="Select country code"
                  className="h-12 w-full rounded-xl border-[#4A3525]/20 bg-white text-[#2B211B] dark:border-white/15 dark:bg-[#17130F] dark:text-[#FAF7F2] sm:w-[140px]"
                >
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="+977">Nepal (+977)</SelectItem>
                  <SelectItem value="+1">USA (+1)</SelectItem>
                  <SelectItem value="+91">India (+91)</SelectItem>
                  <SelectItem value="+86">China (+86)</SelectItem>
                  <SelectItem value="+44">UK (+44)</SelectItem>
                  <SelectItem value="+81">Japan (+81)</SelectItem>
                </SelectContent>
              </Select>
              <Input
                id="phone"
                type="tel"
                name="phone"
                placeholder="1234567890"
                value={formData.phone || ""}
                onChange={(e) => handleInputChange("phone", e.target.value)}
                className={`${authInputClass} flex-1`}
              />
            </div>
            <p className="text-xs mt-1 h-4 text-red-700 dark:text-destructive">
              {errors.phone}
            </p>
          </div>

          {/* Email */}
          <div>
            <Label className="text-sm font-semibold mb-1">
              Email <span className="text-destructive">*</span>
            </Label>
            <Input
              name="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email || ""}
              onChange={(e) => handleInputChange("email", e.target.value)}
              className={`${authInputClass} ${
                errors.email
                  ? "border-destructive border-2 focus-visible:border-destructive"
                  : ""
              }`}
            />
            <p className="text-xs mt-1 h-4 text-red-700 dark:text-destructive">
              {errors.email}
            </p>
          </div>

          {/* Password */}
          <div>
            <Label className="text-sm font-semibold mb-1">
              Password <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={formData.password || ""}
                onChange={(e) => handleInputChange("password", e.target.value)}
                className={`${authInputClass} w-full pr-10 ${
                  errors.password
                    ? "border-destructive border-2 focus-visible:border-destructive"
                    : ""
                }`}
              />
              <button
                type="button"
                aria-label="Visibility"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="text-xs mt-1 h-4 text-red-700 dark:text-destructive">
              {errors.password}
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4A3525] px-4 py-3 font-semibold text-white transition-colors duration-200 hover:bg-[#3B5943] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3525]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211B17] ${
              loading ? "opacity-70 cursor-not-allowed" : ""
            }`}
          >
            {loading ? "Creating..." : <>Create account →</>}
          </button>
        </form>

        {/* OR divider */}
        <div className="flex items-center my-6">
          <span className="grow h-px bg-border"></span>
          <span className="px-3 text-[#7D6E61] uppercase text-[11px] font-medium tracking-[0.16em] dark:text-[#B9AA99]">
            OR CONTINUE WITH
          </span>
          <span className="grow h-px bg-border"></span>
        </div>

        {/* Social Buttons */}
        <div className="space-y-3">
          <GoogleSigninButton />
          <FacebookSigninButton />
        </div>

        <p className="text-center text-sm text-[#6B5A4D] dark:text-[#C7B9AA]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#4A3525] underline underline-offset-4 hover:text-[#3B5943] dark:text-[#E7D7C2] dark:hover:text-white"
          >
            Sign in
          </Link>
        </p>
    </div>
  );
};

export default SignupForm;