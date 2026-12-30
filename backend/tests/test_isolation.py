from httpx import AsyncClient

from tests.conftest import USER_A_ID, USER_B_ID


async def test_cross_user_isolation_returns_404_and_ignores_body_owner_id(
    client: AsyncClient,
    user_a_headers: dict[str, str],
    user_b_headers: dict[str, str],
) -> None:
    # User A tries to spoof User B's owner_id in payload -> server stamps User A's JWT sub
    note_a = (
        await client.post(
            "/api/v1/notes",
            headers=user_a_headers,
            json={
                "title": "Elena Private Note",
                "content": "Secret",
                "owner_id": str(USER_B_ID),
            },
        )
    ).json()
    assert note_a["owner_id"] == str(USER_A_ID)
    note_a_id = note_a["id"]

    cat_a_id = (
        await client.post(
            "/api/v1/categories",
            headers=user_a_headers,
            json={"name": "Elena Private Category"},
        )
    ).json()["id"]

    tag_a_id = (
        await client.post(
            "/api/v1/tags",
            headers=user_a_headers,
            json={"name": "elena-private"},
        )
    ).json()["id"]

    item_a_id = (
        await client.post(
            f"/api/v1/notes/{note_a_id}/checklist-items",
            headers=user_a_headers,
            json={"text": "Elena task"},
        )
    ).json()["id"]

    # User B lists notes/categories/tags -> must see none of User A's records
    assert (await client.get("/api/v1/notes", headers=user_b_headers)).json()["items"] == []
    assert (await client.get("/api/v1/categories", headers=user_b_headers)).json() == []
    assert (await client.get("/api/v1/tags", headers=user_b_headers)).json() == []

    # User B tries every note mutation/read with User A's UUID -> all 404
    assert (
        await client.get(f"/api/v1/notes/{note_a_id}", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/notes/{note_a_id}", headers=user_b_headers, json={"title": "Hacked"}
        )
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/notes/{note_a_id}", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.post(f"/api/v1/notes/{note_a_id}/restore", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/notes/{note_a_id}/permanent", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.post(f"/api/v1/notes/{note_a_id}/pin", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.post(f"/api/v1/notes/{note_a_id}/archive", headers=user_b_headers)
    ).status_code == 404

    # Cross-owner category/tag/checklist attacks -> all 404
    assert (
        await client.patch(
            f"/api/v1/categories/{cat_a_id}", headers=user_b_headers, json={"name": "Hijack"}
        )
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/categories/{cat_a_id}", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/tags/{tag_a_id}", headers=user_b_headers, json={"name": "hijack"}
        )
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/tags/{tag_a_id}", headers=user_b_headers)
    ).status_code == 404
    assert (
        await client.post(
            f"/api/v1/notes/{note_a_id}/tags/{tag_a_id}", headers=user_b_headers
        )
    ).status_code == 404
    assert (
        await client.get(
            f"/api/v1/notes/{note_a_id}/checklist-items", headers=user_b_headers
        )
    ).status_code == 404
    assert (
        await client.patch(
            f"/api/v1/notes/{note_a_id}/checklist-items/{item_a_id}",
            headers=user_b_headers,
            json={"is_completed": True},
        )
    ).status_code == 404

    # User B cannot attach User A's category or tag to User B's own note
    assert (
        await client.post(
            "/api/v1/notes",
            headers=user_b_headers,
            json={"title": "Marcus Note", "category_id": cat_a_id},
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/notes",
            headers=user_b_headers,
            json={"title": "Marcus Note", "tag_ids": [tag_a_id]},
        )
    ).status_code == 404
