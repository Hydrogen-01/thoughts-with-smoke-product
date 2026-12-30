import asyncio

from httpx import AsyncClient


async def test_create_get_update_note_and_title_normalization(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    create_resp = await client.post(
        "/api/v1/notes",
        headers=user_a_headers,
        json={"title": "   ", "content": "Calm editorial writing", "note_type": "text"},
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["title"] == "Untitled Note"
    assert created["content"] == "Calm editorial writing"
    note_id = created["id"]

    get_resp = await client.get(f"/api/v1/notes/{note_id}", headers=user_a_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == note_id

    patch_resp = await client.patch(
        f"/api/v1/notes/{note_id}",
        headers=user_a_headers,
        json={"title": "Architecture Notes", "content": "FastAPI modular monolith"},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["title"] == "Architecture Notes"
    assert updated["content"] == "FastAPI modular monolith"


async def test_pin_archive_trash_restore_and_permanent_delete(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/notes",
        headers=user_a_headers,
        json={"title": "Lifecycle Note", "content": "Testing transitions"},
    )
    note_id = resp.json()["id"]

    # Pin & unpin
    pinned = (await client.post(f"/api/v1/notes/{note_id}/pin", headers=user_a_headers)).json()
    assert pinned["is_pinned"] is True
    pinned_list = (await client.get("/api/v1/notes?pinned=true", headers=user_a_headers)).json()
    assert [n["id"] for n in pinned_list["items"]] == [note_id]

    unpinned = (await client.delete(f"/api/v1/notes/{note_id}/pin", headers=user_a_headers)).json()
    assert unpinned["is_pinned"] is False

    # Archive & unarchive
    archived = (
        await client.post(f"/api/v1/notes/{note_id}/archive", headers=user_a_headers)
    ).json()
    assert archived["is_archived"] is True
    active_list = (await client.get("/api/v1/notes", headers=user_a_headers)).json()
    assert active_list["items"] == []
    arch_list = (await client.get("/api/v1/notes?archived=true", headers=user_a_headers)).json()
    assert [n["id"] for n in arch_list["items"]] == [note_id]

    unarchived = (
        await client.delete(f"/api/v1/notes/{note_id}/archive", headers=user_a_headers)
    ).json()
    assert unarchived["is_archived"] is False

    # Soft delete & restore
    trashed = (await client.delete(f"/api/v1/notes/{note_id}", headers=user_a_headers)).json()
    assert trashed["deleted_at"] is not None
    trash_list = (await client.get("/api/v1/notes?trashed=true", headers=user_a_headers)).json()
    assert [n["id"] for n in trash_list["items"]] == [note_id]

    restored = (
        await client.post(f"/api/v1/notes/{note_id}/restore", headers=user_a_headers)
    ).json()
    assert restored["deleted_at"] is None

    # Permanent delete
    perm_resp = await client.delete(
        f"/api/v1/notes/{note_id}/permanent", headers=user_a_headers
    )
    assert perm_resp.status_code == 204
    missing_resp = await client.get(f"/api/v1/notes/{note_id}", headers=user_a_headers)
    assert missing_resp.status_code == 404


async def test_search_and_keyset_pagination(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    created_ids: list[str] = []
    for i in range(5):
        r = await client.post(
            "/api/v1/notes",
            headers=user_a_headers,
            json={"title": f"Note {i}", "content": "smoke" if i % 2 == 0 else "ember"},
        )
        assert r.status_code == 201
        created_ids.append(r.json()["id"])
        await asyncio.sleep(0.005)

    # Search
    search = (await client.get("/api/v1/notes?query=SMOKE", headers=user_a_headers)).json()
    assert search["total_count"] == 3

    # Keyset pagination
    page1 = (await client.get("/api/v1/notes?limit=2", headers=user_a_headers)).json()
    assert len(page1["items"]) == 2
    assert page1["has_more"] is True
    assert page1["total_count"] == 5

    page2 = (
        await client.get(
            f"/api/v1/notes?limit=2&cursor={page1['next_cursor']}",
            headers=user_a_headers,
        )
    ).json()
    assert len(page2["items"]) == 2
    assert page2["has_more"] is True

    page3 = (
        await client.get(
            f"/api/v1/notes?limit=2&cursor={page2['next_cursor']}",
            headers=user_a_headers,
        )
    ).json()
    assert len(page3["items"]) == 1
    assert page3["has_more"] is False

    seen = [n["id"] for p in (page1, page2, page3) for n in p["items"]]
    assert seen == list(reversed(created_ids))

    # Malformed cursor
    bad = await client.get("/api/v1/notes?cursor=not-valid-base64", headers=user_a_headers)
    assert bad.status_code == 400
    assert bad.json()["code"] == "VALIDATION_ERROR"
