from httpx import AsyncClient


async def test_categories_crud_uniqueness_and_nullify_on_delete(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    cat_resp = await client.post(
        "/api/v1/categories",
        headers=user_a_headers,
        json={"name": "Architecture", "color": "#F48037"},
    )
    assert cat_resp.status_code == 201
    cat_id = cat_resp.json()["id"]

    # Case-insensitive duplicate conflict
    dup = await client.post(
        "/api/v1/categories",
        headers=user_a_headers,
        json={"name": "architecture"},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "CONFLICT"

    # Update category
    upd = await client.patch(
        f"/api/v1/categories/{cat_id}",
        headers=user_a_headers,
        json={"name": "System Design", "color": "#5E6064"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "System Design"

    # Create note in category and filter by it + uncategorized
    note_resp = await client.post(
        "/api/v1/notes",
        headers=user_a_headers,
        json={"title": "Categorized", "category_id": cat_id},
    )
    note_id = note_resp.json()["id"]
    filtered = (
        await client.get(f"/api/v1/notes?category_id={cat_id}", headers=user_a_headers)
    ).json()
    assert [n["id"] for n in filtered["items"]] == [note_id]

    # Delete category -> note survives with category_id = null
    del_resp = await client.delete(f"/api/v1/categories/{cat_id}", headers=user_a_headers)
    assert del_resp.status_code == 204
    note_after = (await client.get(f"/api/v1/notes/{note_id}", headers=user_a_headers)).json()
    assert note_after["category_id"] is None
    assert note_after["category"] is None

    uncat = (await client.get("/api/v1/notes?category_id=null", headers=user_a_headers)).json()
    assert [n["id"] for n in uncat["items"]] == [note_id]


async def test_tags_crud_association_and_filtering(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    tag_resp = await client.post(
        "/api/v1/tags", headers=user_a_headers, json={"name": "#deep-work"}
    )
    assert tag_resp.status_code == 201
    tag_id = tag_resp.json()["id"]
    assert tag_resp.json()["name"] == "deep-work"

    # Duplicate conflict
    dup = await client.post("/api/v1/tags", headers=user_a_headers, json={"name": "DEEP-WORK"})
    assert dup.status_code == 409

    # Associate & filter
    note_id = (
        await client.post("/api/v1/notes", headers=user_a_headers, json={"title": "Focus"})
    ).json()["id"]
    attached = (
        await client.post(f"/api/v1/notes/{note_id}/tags/{tag_id}", headers=user_a_headers)
    ).json()
    assert [t["id"] for t in attached["tags"]] == [tag_id]

    filtered = (
        await client.get(f"/api/v1/notes?tag_id={tag_id}", headers=user_a_headers)
    ).json()
    assert [n["id"] for n in filtered["items"]] == [note_id]

    # Disassociate
    detached = (
        await client.delete(f"/api/v1/notes/{note_id}/tags/{tag_id}", headers=user_a_headers)
    ).json()
    assert detached["tags"] == []

    # Re-attach then delete tag -> cascades association cleanly
    await client.post(f"/api/v1/notes/{note_id}/tags/{tag_id}", headers=user_a_headers)
    assert (
        await client.delete(f"/api/v1/tags/{tag_id}", headers=user_a_headers)
    ).status_code == 204
    note_after = (await client.get(f"/api/v1/notes/{note_id}", headers=user_a_headers)).json()
    assert note_after["tags"] == []
