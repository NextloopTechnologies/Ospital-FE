"use client";

import { useState } from "react";
import { toast } from "sonner";
import ImagePreview from "@/components/ImagePreview";
import { documentOpenMode } from "./ClaimDocumentsCard";
import DocumentUploadCard from "./DocumentUploadCard";
import DocumentChecksCard from "./DocumentChecksCard";
import UploadedDocumentsCard from "./UploadedDocumentsCard";
import EmptyState from "./EmptyState";
import TabLoadingState from "./TabLoadingState";
import TabErrorState from "./TabErrorState";
import { NO_DOCUMENTS_MESSAGE } from "@/lib/documents";
import type { ClaimDocumentsState } from "./useClaimDocuments";
import type { ClaimDocument } from "@/types/claimDetail";

const SAMPLE_PREVIEW_TEXT = "This is a sample document. It opens once the Claim API provides file links.";

/** The Documents tab. Its state comes from useClaimDocuments, held by the page. */
export default function ClaimDocumentsTab({ state: d }: { state: ClaimDocumentsState }) {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const documents = d.documents ?? [];

  // the same way of opening a file as the other tabs
  const view = (doc: ClaimDocument) => {
    const mode = documentOpenMode(doc);
    if (mode === "image") setPreview({ url: doc.url as string, name: doc.fileName });
    else if (mode === "tab") window.open(doc.url as string, "_blank", "noopener");
    else toast.info(SAMPLE_PREVIEW_TEXT);
  };

  const download = async (doc: ClaimDocument) => {
    setDownloading(doc.id);
    try {
      const { url, fileName } = await d.getDownload(doc.id);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed, please try again");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-5">
      {d.status === "loading" && <TabLoadingState label="Loading documents" />}

      {d.status === "error" && <TabErrorState tabName="Documents" onRetry={d.reload} />}

      {d.status === "ready" && (
        <>
          <DocumentUploadCard    
            pending={d.pending}    
            sharedStage={d.sharedStage}    
            errors={d.selectionErrors}    
            onAdd={d.addFiles}    
            onStageForAll={d.setStageForAll}    
            onStage={d.setStage}    
            onType={d.setDocumentType}    
            onRemove={d.remove}    
            onRetry={(id) => void d.uploadOne(id)}    
            onClear={d.clearList}    
            onUpload={() => void d.uploadRemaining()}    
          />

          {documents.length === 0 ? (
            <EmptyState title={NO_DOCUMENTS_MESSAGE} description="Files you upload are listed here with their stage and type." />
          ) : (
            <>
              <DocumentChecksCard
                checks={d.checks}
                status={d.checksStatus}
                documents={documents}
                claimFile={d.claimFile}
                building={d.building}
                buildError={d.buildError}
                onRetry={d.retryChecks}
                onOpen={(id) => {
                  const doc = documents.find((x) => x.id === id);
                  if (doc) view(doc);
                }}
                onBuild={() => void d.buildClaimFile()}
              />
              <UploadedDocumentsCard documents={documents} downloading={downloading} onView={view} onDownload={(doc) => void download(doc)} />
            </>
          )}
        </>
      )}

      <ImagePreview open={!!preview} onClose={() => setPreview(null)} file={preview?.url} documentName={preview?.name} />
    </div>
  );
}
