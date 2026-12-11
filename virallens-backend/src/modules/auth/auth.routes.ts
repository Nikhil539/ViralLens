import { Router } from "express";
import { asyncHandler } from "../../lib/http.js";
import { validateBody } from "../../middleware/validate.js";
import { signup, login } from "./auth.controller.js";
import { signupSchema, loginSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post("/signup", validateBody(signupSchema), asyncHandler(signup));
authRouter.post("/login", validateBody(loginSchema), asyncHandler(login));
