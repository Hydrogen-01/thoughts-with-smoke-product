from httpx import AsyncClient


async def test_checklist_crud_toggle_and_reorder(
    client: AsyncClient, user_a_headers: dict[str, str]
) -> None:
    note_id = (
        await client.post(
            "/api/v1/notes",
            headers=user_a_headers,
            json={"title": "Launch Checklist", "note_type": "checklist"},
        )
    ).json()["id"]

    item1 = (
        await client.post(
            f"/api/v1/notes/{note_id}/checklist-items",
            headers=user_a_headers,
            json={"text": "Scaffold backend"},
        )
    ).json()
    item2 = (
        await client.post(
            f"/api/v1/notes/{note_id}/checklist-items",
            headers=user_a_headers,
            json={"text": "Write tests"},
        )
    ).json()

    assert item1["position"] == 0
    assert item2["position"] == 1

    # Toggle complete
    updated = (
        await client.patch(
            f"/api/v1/notes/{note_id}/checklist-items/{item1['id']}",
            headers=user_a_headers,
            json={"is_completed": True},
        )
    ).json()
    assert updated["is_completed"] is True

    # Reorder
    reordered = (
        await client.post(
            f"/api/v1/notes/{note_id}/checklist-items/reorder",
            headers=user_a_headers,
            json={"item_ids": [item2["id"], item1["id"]]},
        )
    ).json()
    assert [i["id"] for i in reordered] == [item2["id"], item1["id"]]
    assert [i["position"] for i in reordered] == [0, 1]

    # Invalid reorder (missing item)
    bad = await client.post(
        f"/api/v1/notes/{note_id}/checklist-items/reorder",
        headers=user_a_headers,
        json={"item_ids": [item1["id"]]},
    )
    assert bad.status_code == 400

    # Delete item
    del_resp = await client.delete(
        f"/api/v1/notes/{note_id}/checklist-items/{item1['id']}",
        headers=user_a_headers,
    )
    assert del_resp.status_code == 204
    remaining = (
        await client.get(f"/api/v1/notes/{note_id}/checklist-items", headers=user_a_headers)
    ).json()
    assert [i["id"] for i in remaining] == [item2["id"]]
