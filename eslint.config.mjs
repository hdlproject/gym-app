import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const config = [{ ignores:["design/**", ".next/**", ".open-next/**"] }, ...nextVitals, ...nextTypeScript];

export default config;
