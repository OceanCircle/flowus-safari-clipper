export interface RichTextInput {
  type: "text";
  text: {
    content: string;
    link: { url: string } | null;
  };
  annotations: {
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
    color: string;
  };
  plain_text: string;
  href: string | null;
}

export interface FlowUsBlock {
  object: "block";
  type: string;
  children?: FlowUsBlock[];
  [key: string]: unknown;
}

export interface FlowUsFileUpload {
  object: "file_upload";
  id: string;
  upload_url: string;
  oss_name: string;
  file_url: string;
  size: number;
  expiry_time: string;
  method: "PUT";
  headers: Record<string, string>;
}

export interface FlowUsPage {
  object: "page";
  id: string;
  url?: string;
  [key: string]: unknown;
}

export interface FlowUsDatabase {
  object: "database";
  id: string;
  properties: Record<
    string,
    {
      id?: string;
      name?: string;
      type: string;
      [key: string]: unknown;
    }
  >;
  [key: string]: unknown;
}

export interface FlowUsErrorBody {
  object?: "error";
  status?: number;
  code?: string;
  message?: string;
  request_id?: string;
  details?: Array<Record<string, unknown>>;
}
