import mongoose, { Schema, Document } from "mongoose";

export type UserRole = "system_admin" | "pm" | "developer_tl" | "qa_tl" | "developer" | "qa";

export interface IUser extends Document {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: Date;
    updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, trim: true, lowercase: true },
        passwordHash: { type: String, required: true },
        role: {
            type: String,
            enum: ["system_admin", "pm", "developer_tl", "qa_tl", "developer", "qa"],
            default: "developer",
        },
    },
    { timestamps: true }
);

export const User = mongoose.model<IUser>("User", UserSchema);
