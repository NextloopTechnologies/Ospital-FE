"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimDocumentsService, type ClaimDocumentsService } from "@/services/claimDocuments";
import { applyStageToAll, checkSelection, isUploadable, suggestDocumentType } from "@/lib/documents";
import type { ClaimDocument, DocumentStage } from "@/types/claimDetail";
import type { ClaimFile, DocumentCheck, PendingFile } from "@/types/claimDocuments";

export type LoadStatus = "loading" | "ready" | "error";

type Options = {
  service?: ClaimDocumentsService;
  uploadedBy?: string | null;
  /** changes when the claim's documents change elsewhere, so the list is read again */
  revision?: string;
  /** called after a file is uploaded, so the rest of the page (tab count, other tabs) reads the claim again */
  onUploaded?: () => void;
};

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

let nextId = 0;

/**
 * The claim's documents, the checks on them, the files waiting to upload and the claim file. The page holds this, so
 * switching tabs does not lose the waiting files or stop an upload.
 */
export function useClaimDocuments(claimId: string, options: Options = {}) {
  const service = options.service ?? claimDocumentsService;
  const [documents, setDocuments] = useState<ClaimDocument[] | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [checks, setChecks] = useState<DocumentCheck[]>([]);
  const [checksStatus, setChecksStatus] = useState<LoadStatus>("loading");
  const [pending, setPendingState] = useState<PendingFile[]>([]);
  const [sharedStage, setSharedStage] = useState<DocumentStage | null>(null);
  const [selectionErrors, setSelectionErrors] = useState<string[]>([]);
  const [claimFile, setClaimFile] = useState<ClaimFile | null>(null);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // the ref is the current list, so two quick clicks see each other's changes and nothing is uploaded twice
  const pendingRef = useRef<PendingFile[]>([]);
  const buildingRef = useRef(false);
  const latest = useRef(options);
  latest.current = options;

  const setPending = useCallback((change: (files: PendingFile[]) => PendingFile[]) => {
    pendingRef.current = change(pendingRef.current);
    setPendingState(pendingRef.current);
  }, []);
  const patch = useCallback((id: string, values: Partial<PendingFile>) => setPending((files) => files.map((p) => (p.id === id ? { ...p, ...values } : p))), [setPending]);

  const runChecks = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setChecks(await service.runChecks(claimId, { signal }));
        setChecksStatus("ready");
      } catch (error) {
        if (!isAbort(error)) setChecksStatus("error");
      }
    },
    [claimId, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    setStatus((current) => (current === "ready" ? current : "loading"));
    service
      .getDocuments(claimId, { signal: controller.signal })
      .then((result) => {
        setDocuments(result);
        setStatus("ready");
        void runChecks(controller.signal);
      })
      .catch((error) => {
        // a refresh that fails keeps the list already on screen
        if (!isAbort(error)) setStatus((current) => (current === "ready" ? current : "error"));
      });
    return () => controller.abort();
  }, [claimId, service, attempt, options.revision, runChecks]);

  const reload = useCallback(() => {
    setStatus("loading");
    setChecksStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  const addFiles = useCallback(
    (chosen: File[]) => {
      const { accepted, errors, duplicates } = checkSelection(chosen, pendingRef.current);
      setSelectionErrors([...errors, ...duplicates.map((name) => `${name} is already in the list.`)]);
      if (accepted.length === 0) return;
      setPending((files) => [
        ...files,
        ...accepted.map((file) => ({
          id: `p${++nextId}`,
          file,
          stage: sharedStage,
          stageChosen: false,
          documentType: suggestDocumentType(file.name),
          state: "pending" as const,
          progress: 0,
          error: null,
        })),
      ]);
    },
    [setPending, sharedStage],
  );

  const setStageForAll = useCallback(
    (stage: DocumentStage, force = false) => {
      setSharedStage(stage);
      setPending((files) => applyStageToAll(files, stage, force));
    },
    [setPending],
  );
  const setStage = useCallback((id: string, stage: DocumentStage) => patch(id, { stage, stageChosen: true }), [patch]);
  const setDocumentType = useCallback((id: string, documentType: string | null) => patch(id, { documentType }), [patch]);

  /** A file being uploaded stays; one already uploaded is a claim document and is not touched by removing its row. */
  const remove = useCallback((id: string) => setPending((files) => files.filter((p) => p.id !== id || p.state === "uploading")), [setPending]);
  const clearList = useCallback(() => {
    setPending((files) => files.filter((p) => p.state === "uploading" || p.state === "uploaded"));
    setSelectionErrors([]);
  }, [setPending]);

  /** Uploads one file and adds it to the claim's documents. Throws when it fails. */
  const uploadDocument = useCallback(
    async (file: File, stage: DocumentStage, documentType: string | null, onProgress?: (progress: number) => void) => {
      const document = await service.uploadDocument(claimId, { file, stage, documentType, uploadedBy: latest.current.uploadedBy ?? null }, { onProgress });
      setDocuments((current) => [...(current ?? []).filter((d) => d.id !== document.id), document]);
      void runChecks();
      latest.current.onUploaded?.();
      return document;
    },
    [claimId, service, runChecks],
  );

  const uploadOne = useCallback(
    async (id: string) => {
      const row = pendingRef.current.find((p) => p.id === id);
      if (!row || !isUploadable(row)) return; // no stage, already uploading or already uploaded
      patch(id, { state: "uploading", progress: 0, error: null });
      try {
        await uploadDocument(row.file, row.stage as DocumentStage, row.documentType, (progress) => patch(id, { progress }));
        patch(id, { state: "uploaded", progress: 100 });
      } catch (error) {
        patch(id, { state: "failed", progress: 0, error: messageOf(error, "The file could not be uploaded.") });
      }
    },
    [uploadDocument, patch],
  );

  const uploadRemaining = useCallback(async () => {
    await Promise.all(pendingRef.current.filter(isUploadable).map((p) => uploadOne(p.id)));
  }, [uploadOne]);

  const buildClaimFile = useCallback(async () => {
    if (buildingRef.current) return false;
    buildingRef.current = true;
    setBuilding(true);
    setBuildError(null);
    try {
      setClaimFile(await service.buildClaimFile(claimId));
      return true;
    } catch (error) {
      setBuildError(messageOf(error, "The claim file could not be built."));
      return false;
    } finally {
      buildingRef.current = false;
      setBuilding(false);
    }
  }, [claimId, service]);

  const getDownload = useCallback((documentId: string) => service.getDownload(claimId, documentId), [claimId, service]);

  return {
    documents, status, reload,
    checks, checksStatus, retryChecks: () => void runChecks(),
    pending, sharedStage, selectionErrors, addFiles, setStageForAll, setStage, setDocumentType, remove, clearList, uploadOne, uploadRemaining, uploadDocument,
    claimFile, building, buildError, buildClaimFile,
    getDownload,
  };
}

export type ClaimDocumentsState = ReturnType<typeof useClaimDocuments>;
