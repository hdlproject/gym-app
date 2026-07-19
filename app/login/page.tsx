import { LoginPage } from "@/components/login-page";
import { redirectLoggedInUser } from "@/lib/auth/page";

export default async function Page(){await redirectLoggedInUser();return <LoginPage/>;}
