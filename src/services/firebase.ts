import { initializeApp } from "firebase/app";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import { LandscapeData } from "../types";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// In-memory cache to prevent redundant writes of large images to Firestore.
// Only write to /landscape_images if the base64 content has actually changed.
const lastSavedImages: Record<string, string> = {};

export const saveLandscapeData = async (data: LandscapeData) => {
  const docRef = doc(db, "landscapes", "default");
  try {
    const { updatedAt, ...cleanData } = data as any;

    // Create a local deep copy to avoid mutating the live React state
    const dataToSave = JSON.parse(JSON.stringify(cleanData));
    const imagePromises: Promise<any>[] = [];

    // Offload C4 diagram JSON to keep main document well below 1MB limit
    if (
      dataToSave.settings?.e2eDiagramJson &&
      dataToSave.settings.e2eDiagramJson !== "" &&
      !dataToSave.settings.e2eDiagramJson.startsWith("ref:")
    ) {
      const jsonDocRef = doc(db, "landscape_images", "e2e_c4_json");
      const isNewJson = lastSavedImages["e2e_c4_json"] !== dataToSave.settings.e2eDiagramJson;

      if (isNewJson) {
        imagePromises.push(
          setDoc(jsonDocRef, {
            content: dataToSave.settings.e2eDiagramJson,
          }).then(() => {
            lastSavedImages["e2e_c4_json"] = dataToSave.settings.e2eDiagramJson;
          }).catch((e) => console.error("[Firebase] Failed to save C4 diagram JSON:", e))
        );
      }
      dataToSave.settings.e2eDiagramJson = "ref:e2e_c4_json";
    }

    // Separate main E2E design image to keep document sizing well below 1MB limit
    if (
      dataToSave.settings?.e2eImageUrl &&
      dataToSave.settings.e2eImageUrl.startsWith("data:")
    ) {
      const imgRef = doc(db, "landscape_images", "e2e_main");
      const sizeBytes = new Blob([dataToSave.settings.e2eImageUrl]).size;
      const isNewImage = lastSavedImages["e2e_main"] !== dataToSave.settings.e2eImageUrl;

      if (isNewImage) {
        console.log(
          `[Firebase] Saving new main diagram (${Math.round(sizeBytes / 1024)} KB) to Firestore.`
        );

        if (sizeBytes > 1048000) {
          console.error(
            `[Firebase] Main diagram image is too large to save (${Math.round(sizeBytes / 1024)} KB). Keeping existing reference.`
          );
          // If too large, preserve existing "ref:e2e_main" reference rather than clearing it out
          // so we don't drop the diagram entirely if a raw file somehow leaked past compression.
        } else {
          imagePromises.push(
            setDoc(imgRef, {
              dataUrl: dataToSave.settings.e2eImageUrl,
            }).then(() => {
              // Cache once written successfully
              lastSavedImages["e2e_main"] = dataToSave.settings.e2eImageUrl;
            }).catch((e) =>
              console.error("[Firebase] Failed to save main diagram:", e),
            ),
          );
        }
      } else {
        console.log("[Firebase] Main diagram unchanged. Skipping redundant write.");
      }
      dataToSave.settings.e2eImageUrl = "ref:e2e_main";
    }

    // Separate group-level diagram images to keep metadata sizing well below 1MB limit
    if (Array.isArray(dataToSave.groups)) {
      for (const group of dataToSave.groups) {
        if (group.imageUrl && group.imageUrl.startsWith("data:")) {
          const sizeBytes = new Blob([group.imageUrl]).size;
          const imgId = `group_${group.id}`;
          const isNewImage = lastSavedImages[imgId] !== group.imageUrl;

          if (isNewImage) {
            console.log(
              `[Firebase] Saving new diagram for group ${group.id} (${Math.round(sizeBytes / 1024)} KB).`
            );

            if (sizeBytes > 1048000) {
              console.error(
                `[Firebase] Group ${group.id} diagram is too large (${Math.round(sizeBytes / 1024)} KB).`
              );
            } else {
              const imgRef = doc(db, "landscape_images", imgId);
              imagePromises.push(
                setDoc(imgRef, {
                  dataUrl: group.imageUrl,
                }).then(() => {
                  lastSavedImages[imgId] = group.imageUrl;
                }).catch((e) =>
                  console.error(
                    `[Firebase] Failed to save group diagram ${group.id}:`,
                    e,
                  ),
                ),
              );
            }
          } else {
            console.log(`[Firebase] Group ${group.id} diagram unchanged. Skipping redundant write.`);
          }
          group.imageUrl = `ref:${imgId}`;
        }
      }
    }

    // Separate use-case-level diagram images to keep metadata sizing well below 1MB limit
    if (Array.isArray(dataToSave.useCases)) {
      for (const useCase of dataToSave.useCases) {
        if (useCase.imageUrl && useCase.imageUrl.startsWith("data:")) {
          const sizeBytes = new Blob([useCase.imageUrl]).size;
          const imgId = `usecase_${useCase.id}`;
          const isNewImage = lastSavedImages[imgId] !== useCase.imageUrl;

          if (isNewImage) {
            console.log(
              `[Firebase] Saving new diagram for use case ${useCase.id} (${Math.round(sizeBytes / 1024)} KB).`
            );

            if (sizeBytes > 1048000) {
              console.error(
                `[Firebase] Use case ${useCase.id} diagram is too large (${Math.round(sizeBytes / 1024)} KB).`
              );
            } else {
              const imgRef = doc(db, "landscape_images", imgId);
              imagePromises.push(
                setDoc(imgRef, {
                  dataUrl: useCase.imageUrl,
                }).then(() => {
                  lastSavedImages[imgId] = useCase.imageUrl;
                }).catch((e) =>
                  console.error(
                    `[Firebase] Failed to save use case diagram ${useCase.id}:`,
                    e,
                  ),
                ),
              );
            }
          } else {
            console.log(`[Firebase] Use case ${useCase.id} diagram unchanged. Skipping redundant write.`);
          }
          useCase.imageUrl = `ref:${imgId}`;
        }
      }
    }

    // Save heavy diagrams into targeted subdocuments
    if (imagePromises.length > 0) {
      await Promise.all(imagePromises);
    }

    // Commit lightweight state configuration safely
    await setDoc(docRef, {
      ...dataToSave,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "landscapes/default");
  }
};

export const fetchImageByRef = async (refId: string): Promise<string | null> => {
  if (lastSavedImages[refId]) {
    return lastSavedImages[refId];
  }
  const docRef = doc(db, "landscape_images", refId);
  try {
    const imgSnap = await getDoc(docRef);
    if (imgSnap.exists()) {
      const dataUrl = imgSnap.data().dataUrl || "";
      lastSavedImages[refId] = dataUrl;
      return dataUrl;
    }
    return "";
  } catch (error) {
    console.error(`Failed to fetch image for refId ${refId}:`, error);
    return null;
  }
};

export const fetchC4DiagramJson = async (): Promise<string | null> => {
  if (lastSavedImages["e2e_c4_json"]) {
    return lastSavedImages["e2e_c4_json"];
  }
  const docRef = doc(db, "landscape_images", "e2e_c4_json");
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const content = snap.data().content || "";
      lastSavedImages["e2e_c4_json"] = content;
      return content;
    }
    return null;
  } catch (error) {
    console.error("Failed to fetch C4 diagram JSON:", error);
    return null;
  }
};

export const fetchLandscapeData = async (): Promise<LandscapeData | null> => {
  const docRef = doc(db, "landscapes", "default");
  try {
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      return null;
    }
    const mainData = docSnap.data() as LandscapeData;
    return mainData as LandscapeData;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, "landscapes/default");
    return null;
  }
};
