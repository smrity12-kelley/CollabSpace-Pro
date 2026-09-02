# CollabSpace Pro Backend

A complete portfolio-grade collaboration backend.

## Included
Authentication/JWT, bcrypt, profile management, profile photo upload, workspaces, owner/admin/member RBAC, invite codes, channels (public/private), real-time channel chat, direct messages, threads, replies, reactions, editing/deleting, pinning, read receipts, typing indicators, online/away/DND/offline presence, file uploads, notifications, message/user/channel search, team tasks, task comments, analytics, workspace settings and Socket.io events.

## Run
1. `npm install`
2. Copy `.env.example` to `.env`
3. Make sure MongoDB is running
4. `npm run dev`

API: http://localhost:5000
Health: http://localhost:5000/api/health

Uploads are stored locally in `uploads/` for development. For production, replace this storage with Cloudinary/S3.
