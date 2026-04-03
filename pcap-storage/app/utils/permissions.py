from enum import Enum
from typing import Set


class Role(str, Enum):
    ADMIN = "admin"
    POWER_USER = "power_user"
    USER = "user"
    READONLY = "readonly"


# 操作权限定义
class Action(str, Enum):
    UPLOAD_PACKET = "upload_packet"
    DOWNLOAD_PACKET = "download_packet"
    LIST_PACKETS = "list_packets"
    VIEW_PACKET_DETAIL = "view_packet_detail"
    TAG_PACKET = "tag_packet"
    DELETE_PACKET = "delete_packet"
    CREATE_TAG = "create_tag"
    DELETE_TAG = "delete_tag"
    MANAGE_USERS = "manage_users"
    VIEW_STATS = "view_stats"


# 权限矩阵
ROLE_PERMISSIONS: dict[Role, Set[Action]] = {
    Role.ADMIN: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET, Action.DELETE_PACKET,
        Action.CREATE_TAG, Action.DELETE_TAG, Action.MANAGE_USERS, Action.VIEW_STATS
    },
    Role.POWER_USER: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET, Action.DELETE_PACKET,
        Action.CREATE_TAG, Action.VIEW_STATS
    },
    Role.USER: {
        Action.UPLOAD_PACKET, Action.DOWNLOAD_PACKET, Action.LIST_PACKETS,
        Action.VIEW_PACKET_DETAIL, Action.TAG_PACKET, Action.DELETE_PACKET,
        Action.CREATE_TAG, Action.DELETE_TAG, Action.VIEW_STATS
    },
    Role.READONLY: {
        Action.DOWNLOAD_PACKET, Action.LIST_PACKETS, Action.VIEW_PACKET_DETAIL, Action.VIEW_STATS
    },
}


def check_permission(role: Role, action: Action) -> bool:
    return action in ROLE_PERMISSIONS.get(role, set())


def get_role_from_string(role_str: str) -> Role:
    try:
        return Role(role_str)
    except ValueError:
        return Role.READONLY
