import * as admin from "firebase-admin";
import { onDocumentWritten, onDocumentCreated } from "firebase-functions/v2/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { checkAndAwardBadges } from "./badges/checkAndAwardBadges";
import { getUserStats } from "./badges/stats";
import { GEMINI_API_KEY, ChatTurn } from "./gemini";
import type { ChatImage } from "./chatLog/extractLogDraft";
import { PLACES_API_KEY } from "./recommend/places";
import { resolveChatAssistant } from "./chatAssistant/chatAssistant";
import { compareMenuPhoto } from "./menuReport/compareMenuPhoto";
import { applyMenuReportChanges } from "./menuReport/applyMenuReportChanges";
import { revertAllAppliedChanges } from "./menuReport/revertAllAppliedChanges";
import { onDrinkWrittenSyncAlgolia } from "./search/syncDrinksToAlgolia";

admin.initializeApp();

export const getMyStats = onCall({ region: "asia-east1" }, async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "請先登入");
    }
    return await getUserStats(request.auth.uid);
});

export const chatAssistant = onCall(
    { region: "asia-east1", secrets: [GEMINI_API_KEY, PLACES_API_KEY] },
    async (request) => {
        if (!request.auth) {
            throw new HttpsError("unauthenticated", "請先登入");
        }
        const { message, history, image, location } = request.data as {
            message?: string;
            history?: ChatTurn[];
            image?: ChatImage;
            location?: { lat: number; lng: number };
        };
        const hasMessage = typeof message === "string" && !!message.trim();
        const hasImage = !!image?.data;
        if (!hasMessage && !hasImage) {
            throw new HttpsError("invalid-argument", "訊息內容不能是空的");
        }
        return await resolveChatAssistant(
            admin.firestore(),
            GEMINI_API_KEY.value(),
            PLACES_API_KEY.value(),
            hasMessage ? (message as string) : "",
            history ?? [],
            location ?? null,
            image
        );
    }
);

function onUidDocumentWritten(documentPath: string) {
    return onDocumentWritten({ document: documentPath, region: "asia-east1" }, async (event) => {
        const uid = event.data?.after.data()?.uid ?? event.data?.before.data()?.uid;
        if (!uid) return;

        await checkAndAwardBadges(uid);
    });
}

export const onLogWritten = onUidDocumentWritten("logs/{logId}");
export const onFavoriteBrandWritten = onUidDocumentWritten("favoriteBrands/{docId}");
export const onFavoriteDrinkWritten = onUidDocumentWritten("favoriteDrinks/{docId}");
export const onRatingWritten = onUidDocumentWritten("ratings/{docId}");
export const onCommentWritten = onUidDocumentWritten("comments/{commentId}");

export const onMenuReportCreated = onDocumentCreated(
    { document: "menuReports/{reportId}", region: "asia-east1", secrets: [GEMINI_API_KEY] },
    async (event) => {
        const snap = event.data;
        if (!snap) return;

        const report = snap.data() as { brandSlug?: string; photoUrl?: string | null };
        if (!report.photoUrl || !report.brandSlug) {
            return;
        }

        try {
            const diff = await compareMenuPhoto(
                admin.firestore(),
                GEMINI_API_KEY.value(),
                report.brandSlug,
                report.photoUrl
            );
            await snap.ref.update({
                aiDiffStatus: "done",
                aiDiff: diff,
            });
        } catch (err) {
            logger.error("menuReport AI比對失敗", { reportId: event.params.reportId, err });
            await snap.ref.update({
                aiDiffStatus: "error",
                aiDiffError: err instanceof Error ? err.message : String(err),
            });
        }
    }
);

function assertAdmin(isAuthed: boolean, isAdmin: boolean): void {
    if (!isAuthed) {
        throw new HttpsError("unauthenticated", "請先登入");
    }
    if (!isAdmin) {
        throw new HttpsError("permission-denied", "只有管理員能執行這個操作");
    }
}

export const applyMenuReportDecision = onCall({ region: "asia-east1" }, async (request) => {
    assertAdmin(!!request.auth, request.auth?.token.admin === true);
    const { reportId, approvedDiffIds } = request.data as {
        reportId?: string;
        approvedDiffIds?: string[];
    };
    if (!reportId || !Array.isArray(approvedDiffIds)) {
        throw new HttpsError("invalid-argument", "缺少reportId或approvedDiffIds");
    }
    return await applyMenuReportChanges(admin.firestore(), reportId, approvedDiffIds);
});

export const revertAllMenuReportChanges = onCall({ region: "asia-east1" }, async (request) => {
    assertAdmin(!!request.auth, request.auth?.token.admin === true);
    const { reportId } = request.data as { reportId?: string };
    if (!reportId) {
        throw new HttpsError("invalid-argument", "缺少reportId");
    }
    return await revertAllAppliedChanges(admin.firestore(), reportId);
});

export { onDrinkWrittenSyncAlgolia };
