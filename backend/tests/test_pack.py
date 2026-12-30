from httpx import AsyncClient


async def test_pack_requires_auth(client: AsyncClient) -> None:
    res = await client.get("/api/v1/pack")
    assert res.status_code == 401


async def test_pack_lifecycle_and_user_isolation(
    client: AsyncClient,
    user_a_headers: dict[str, str],
    user_b_headers: dict[str, str],
) -> None:
    # Initial default state for User A
    res = await client.get("/api/v1/pack", headers=user_a_headers)
    assert res.status_code == 200
    assert res.json()["smoked_count"] == 0
    assert res.json()["total_smoked"] == 0
    assert res.json()["pack_capacity"] == 10

    # Ash two cigarettes for User A
    r1 = await client.patch("/api/v1/pack", json={"action": "ash"}, headers=user_a_headers)
    assert r1.status_code == 200
    assert r1.json()["smoked_count"] == 1
    assert r1.json()["total_smoked"] == 1

    r2 = await client.patch("/api/v1/pack", json={"action": "ash"}, headers=user_a_headers)
    assert r2.status_code == 200
    assert r2.json()["smoked_count"] == 2
    assert r2.json()["total_smoked"] == 2

    # User B remains completely isolated at 0
    rb = await client.get("/api/v1/pack", headers=user_b_headers)
    assert rb.status_code == 200
    assert rb.json()["smoked_count"] == 0
    assert rb.json()["total_smoked"] == 0

    # Refill resets smoked_count to 0 while preserving lifetime total_smoked
    r3 = await client.patch("/api/v1/pack", json={"action": "refill"}, headers=user_a_headers)
    assert r3.status_code == 200
    assert r3.json()["smoked_count"] == 0
    assert r3.json()["total_smoked"] == 2
