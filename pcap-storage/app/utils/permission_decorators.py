from functools import wraps
from typing import Callable
from fastapi import HTTPException, status
from app.utils.permissions import Action, check_permission, get_role_from_string, Role

def require_action(action: Action) -> Callable:
    """
    Action 级别权限装饰器
    验证当前用户是否具有指定操作的权限
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if not check_permission(user_role, action):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator


def require_roles(allowed_roles: list[Role]) -> Callable:
    """
    角色级别权限装饰器
    验证当前用户是否属于指定角色列表
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

            user_role = get_role_from_string(current_user.role)
            if user_role not in allowed_roles:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

            return await func(*args, **kwargs)
        return wrapper
    return decorator
