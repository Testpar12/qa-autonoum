import multer, { MulterError } from "multer";
import { Request, Response, NextFunction } from "express";
import { StatusCodes } from "http-status-codes";
import { APIError } from "../errors/APIError.js";


const storage = multer.memoryStorage(); // Store files in memory instead of on disk

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limit file size to 10MB
  },
});

export const filesUpload = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  upload.array("file", 10)(req, res, (err) => {
    if (err && err instanceof MulterError) {
      console.log("Multer Error in FileUpload Middleware", err);
      // Fixed: The user's snippet had a typo or old path "../error/apiError"
      throw new APIError(
        StatusCodes.BAD_REQUEST,
        `The error happened in ${err.field} field server expects any media in a "file" field in request/reason: ${err.message}:${err.name}`
      )
    }

    if (err) {
      // Fixed: Use APIError for consistency
      throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, err.message);
    }
    
    // Note: req.files is defined when using upload.array
    const files = req.files as Express.Multer.File[];
    
    req.body = req.body || {};
    req.body.files = files;
    next();
  });
};
