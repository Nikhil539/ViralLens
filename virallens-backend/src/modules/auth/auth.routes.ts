import { Router } from "express";
import { asyncHandler } from "../../lib/http.js";
import { validateBody } from "../../middleware/validate.js";
import { signup } from "./auth.controller.js";
import { signupSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post("/signup", validateBody(signupSchema), asyncHandler(signup));
