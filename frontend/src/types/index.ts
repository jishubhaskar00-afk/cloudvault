export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  bio?: string | null;
  role: "STANDARD" | "ADMIN" | "SHARED";
  is_verified: boolean;
  created_at: string;
  plan: {
    name: string;
    display_name: string;
    quota_bytes: number;
  };
  storage: {
    used_bytes: number;
    reserved_bytes: number;
  };
}

export interface FolderItem {
  id: string;
  name: string;
  parent_id?: string | null;
  color?: string;
  owner_id: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface FileItem {
  id: string;
  name: string;
  extension: string;
  mime_type: string;
  category: string;
  size_bytes: number;
  current_version_number: number;
  owner_id: string;
  owner_name: string;
  folder_id?: string | null;
  is_favorite: boolean;
  is_shared: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface FileVersionItem {
  id: string;
  version_number: number;
  size_bytes: number;
  mime_type: string;
  checksum?: string | null;
  is_current: boolean;
  created_at: string;
}

export interface ShareLinkItem {
  id: string;
  token: string;
  allow_download: boolean;
  has_password: boolean;
  expires_at?: string | null;
  is_active: boolean;
  access_count: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}
